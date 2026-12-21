import { getLang } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { usePromptStore } from '../../stores/prompt'
import { flushCandidateDraftsV1 } from '../agent/candidate-draft-coordinator'
import { getOrCreateAgentConversation, MASTER_AUTHOR_CONVERSATION_PURPOSE, readActiveAgentConversationV1, readAgentEvents,
  WORLD_HISTORY_MASTER_PURPOSE_V1 } from '../agent/conversation-channel'
import { appendAgentEvent, updateAgentEventCandidate } from '../agent/conversations'
import { assertHistoryEventCandidateReadyV1, historyEventModelCategoryV1 } from '../agent/history-events-copilot'
import { assertHistoryTextCandidateReadyV1, historyTextLabelsV1, HISTORY_TEXT_MODEL_CATEGORY_V1, historyTextCandidateMatchesBusinessV1,
  historyTextPromptModuleV1, parseHistoryTextOutputV1, parseHistoryTextSnapshotV1, type HistoryTextRequestV1 } from '../agent/history-text-copilot'
import { masterConversationPendingCandidatesV1, prepareMasterConversationExecutionV1, recordMasterConversationRequestV1 } from '../agent/master-conversation-workflow'
import { bindMasterCopilotStopV1, claimMasterCopilotScope, isMasterCopilotScopeBusy, masterCopilotAuthorScopeKeyV1,
  masterCopilotStopTokenV1, readVisibleCandidateDraft, releaseMasterCopilotScope, stopMasterCopilotV1 } from '../agent/master-copilot-session'
import { createMasterAgentPlan, type PinnedMasterAgentTaskV1 } from '../agent/orchestrator'
import { powerAuthoringLabelV1, type PowerAuthoringRequestV1 } from '../agent/power-authoring-copilot'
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
import { assertMcpPowerCandidateReady, assertMcpPowerRunOwner, POWER_AUTHORING_CATEGORY, POWER_AUTHORING_SKILL, prepareMcpPowerTask, previewMcpPowerFactEffects, readMcpPowerPartition,
  readMcpPowerRunResult, readMcpPowerRunSource, refreshMcpPowerStores, reviewMcpPowerCandidate, stalePowerSource, type McpPowerReview } from './power-authoring'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Status = McpToolArguments['storyforge_history_text_run_status']['target']
type TextStart = McpToolArguments['storyforge_history_text_run_start']
type Start = TextStart | McpToolArguments['storyforge_history_event_run_start'] | McpToolArguments['storyforge_history_keyword_run_start']
  | McpToolArguments['storyforge_world_power_run_start']
type Read = McpToolArguments['storyforge_history_text_run_read']
type Change = McpToolArguments['storyforge_history_text_run_change']
type Model = Awaited<ReturnType<typeof captureMcpModel>>
export type WorldOriginRunRecovery = { action: Change['change']['kind']; sequence: number }
export type WorldOriginRunKind = 'text' | 'event' | 'keyword' | 'power'
type RunRequest = { kind: 'text'; request: HistoryTextRequestV1 } | { kind: 'event'; request: HistoryEventCreationRequestV1 }
  | { kind: 'keyword'; request: HistoryKeywordRunRequest } | { kind: 'power'; request: PowerAuthoringRequestV1 }
const textSkill = 'world-origin.history-text'
const openStates = ['planned', 'running', 'paused', 'recovering', 'awaiting_confirmation', 'verifying']
const interruptibleStates = ['planned', 'running', 'paused', 'recovering']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_d84d45e09771e2097a08aa82', 'The native run or author draft changed. Review its current state again.'))
const operationFingerprintKeys = { text: 'historyTextOperation', event: 'historyEventOperation', keyword: 'historyKeywordOperation', power: 'powerAuthoringOperation' }
const fingerprint = (operationId: string, kind: WorldOriginRunKind) => hashCanonicalValue({ [operationFingerprintKeys[kind]]: operationId })

export type McpWorldOriginRunReview = {
  action: 'start' | 'source' | 'candidate' | 'response' | Change['change']['kind']
  label: string
  group?: string
  mode: HistoryTextRequestV1['mode'] | HistoryEventCreationRequestV1['mode'] | HistoryKeywordRunMode | 'power'
  kind: WorldOriginRunKind
  text?: string
  template?: string
  prompt?: TextStart['prompt']
  runId?: number
  count?: number
  references?: (McpHistoryEventReference | McpHistoryKeywordReference)[]
  power?: McpPowerReview
}

function worldOriginSkillKind(skillId: string | undefined): WorldOriginRunKind | undefined {
  if (skillId === textSkill) return 'text'
  if (skillId === 'world-origin.history-events' || skillId === 'world-origin.history-event-refine') return 'event'
  if (isHistoryKeywordSkill(skillId)) return 'keyword'
  if (skillId === POWER_AUTHORING_SKILL) return 'power'
}

function worldOriginContractKind(contract: AgentRunContract) {
  const tasks = contract.executionBindings?.filter(binding => binding.stepId.startsWith('master:'))
  return isMasterAgentRunWorkflowKindV1(contract.workflowKind) && tasks?.length === 1 ? worldOriginSkillKind(tasks[0].skillId) : undefined
}

async function channelFor(owner: Owner, worldGroupId: number | null, kind: WorldOriginRunKind) {
  if (kind === 'power') assertMcpPowerRunOwner(owner)
  const partition = await (kind === 'power' ? readMcpPowerPartition(owner, worldGroupId) : getMcpHistoryPartition(owner, worldGroupId))
  const worldHistory = partition.scope.workId === undefined
  const purpose = worldHistory ? WORLD_HISTORY_MASTER_PURPOSE_V1 : MASTER_AUTHOR_CONVERSATION_PURPOSE
  const conversation = await readActiveAgentConversationV1(partition.scope, purpose, worldGroupId)
  const scopeKey = masterCopilotAuthorScopeKeyV1(owner.scope, worldGroupId, worldHistory)
  return { ...partition, purpose, conversationId: conversation?.id, scopeKey }
}

type Channel = Awaited<ReturnType<typeof channelFor>>

async function channelRuns({ scope, conversationId, worldGroupId }: Channel, kind?: WorldOriginRunKind, beforeRunId = Infinity) {
  if (conversationId === undefined) return []
  const rows = await db.agentRuns.where('conversationId').equals(conversationId).toArray()
  return rows.filter(row => {
    if (row.id === undefined || row.id >= beforeRunId || row.projectId !== scope.projectId || (row.worldGroupId ?? null) !== worldGroupId) return false
    if (scope.workId === undefined ? row.worldId !== scope.worldId || row.workId != null : row.workId !== scope.workId) return false
    try {
      const nativeKind = worldOriginContractKind(parseAgentRunContract(JSON.parse(row.contractJson)))
      return nativeKind !== undefined && (kind === undefined || nativeKind === kind)
    } catch { return false }
  }).sort((left, right) => right.id! - left.id!)
}

async function readRun(owner: Owner, kind: WorldOriginRunKind, runId: number, expectedLastSequence?: number) {
  if (kind === 'power') assertMcpPowerRunOwner(owner)
  const scope = kind === 'power' ? owner.scope : getMcpHistoryAuthorScope(owner)
  const identity = await readAgentRunV1(scope, runId).catch(() => { throw mcpUnavailable() })
  if (worldOriginContractKind(identity.contract) !== kind) throw mcpUnavailable()
  const channel = await channelFor(owner, identity.run.worldGroupId ?? null, kind)
  if (channel.conversationId === undefined || identity.run.conversationId !== channel.conversationId) throw mcpUnavailable()
  const { snapshot, candidates, plan } = await restoreMasterAgentCandidatesV1({ scope, runId })
  const task = plan.tasks[0]
  if (plan.tasks.length !== 1 || worldOriginSkillKind(task.skillId) !== kind) throw mcpUnavailable()
  const selection = selectRunRequest(kind, task)
  if (!selection) throw mcpUnavailable()
  if (expectedLastSequence !== undefined && snapshot.projection.lastSequence !== expectedLastSequence) throw changed()
  const step = snapshot.projection.steps['master:' + task.id]
  const candidate = candidates.find(item => item.event.id && item.payload.candidateHash === step?.candidateHash)
  return { snapshot, candidate, channel, step, selection }
}

type NativeRun = Awaited<ReturnType<typeof readRun>>

function selectRunRequest(kind: WorldOriginRunKind, task: Parameters<typeof historyKeywordRunRequest>[0]): RunRequest | undefined {
  if (kind === 'text' && task.historyTextRequest) return { kind, request: task.historyTextRequest }
  if (kind === 'event' && task.historyEventRequest) return { kind, request: task.historyEventRequest }
  if (kind === 'power' && task.powerAuthoringRequest) return { kind, request: task.powerAuthoringRequest }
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
    case 'power': return { mode: 'power' as const, target: selection.request.target }
  }
}

async function describe(run: NativeRun) {
  const { snapshot, candidate, step, channel, selection } = run
  const removal = selection.kind === 'power' && candidate
    ? (await reviewMcpPowerCandidate(candidate.payload.baseSnapshot, candidate.draft).catch(() => undefined))?.removal : undefined
  return { runId: snapshot.run.id, state: snapshot.projection.state, lastSequence: snapshot.projection.lastSequence,
    ...describeRequest(selection), worldGroupId: channel.worldGroupId, group: channel.groupName ?? null,
    authorOwner: channel.scope.workId === undefined ? 'world' : 'work', receiptHash: snapshot.projection.terminalReceiptHash ?? null,
    candidate: candidate && step ? { eventId: candidate.event.id!, hash: step.candidateHash!, state: step.status,
      confirmation: step.confirmation ?? null, adoptionHash: step.adoptionHash ?? null } : null,
    responses: responseArtifacts(snapshot), unknownResponse: unknownResponse(snapshot),
    ...(removal && { removalImpact: { hash: removal.hash, stageIds: removal.stages.map(stage => stage.id) } }),
    canStop: !candidate && interruptibleStates.includes(snapshot.projection.state) && !!masterCopilotStopTokenV1(channel.scopeKey, snapshot.run.id) }
}

export async function describeMcpWorldOriginRun(owner: Owner, kind: WorldOriginRunKind, target: Status) {
  if ('runId' in target) return describe(await readRun(owner, kind, target.runId))
  const channel = await channelFor(owner, target.worldGroupId ?? null, kind)
  const rows = await channelRuns(channel, kind, target.beforeRunId)
  const page = rows.slice(0, 25)
  return { worldGroupId: channel.worldGroupId, group: channel.groupName ?? null,
    runs: page.map(row => ({ runId: row.id!, state: row.status, lastSequence: row.lastSequence, updatedAt: row.updatedAt })),
    nextBeforeRunId: rows.length > page.length ? page[page.length - 1].id! : null }
}

async function readStartSource(owner: Owner, input: Start) {
  const group = input.worldGroupId ?? null
  if ('powerTarget' in input) {
    const source = await readMcpPowerRunSource(owner, input)
    if (source.revision !== input.expectedRevision) throw stalePowerSource()
    return { kind: 'power' as const, input, source }
  }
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
  const channel = await channelFor(owner, selected.source.partition.worldGroupId, selected.kind)
  const events = channel.conversationId === undefined ? [] : await readAgentEvents(channel.conversationId, channel.scope)
  if (masterConversationPendingCandidatesV1(events).length || (await channelRuns(channel)).some(row => openStates.includes(row.status))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_4851879c6cf5c71e332977f5', 'Resolve the original run or pending candidate before starting another.'))
  }
  return { selected, channel, head: events[events.length - 1]?.sequence ?? 0 }
}

function prepareTextTask(input: TextStart) {
  const fieldLabel = historyTextLabelsV1(getLang())[input.field]
  const instruction = input.instruction?.trim() || getProjectCopy().text('/source_a3153f253127085bf63aa2b3')
  const task: PinnedMasterAgentTaskV1 = { id: `history-${crypto.randomUUID()}`, agentId: 'world-origin', skillId: textSkill,
    instruction: getProjectCopy().text('/source_954e49707d7a4348fd823330', { p0: fieldLabel, p1: instruction }), historyTextRequest: { field: input.field, mode: input.mode },
    promptExecution: { version: 1, moduleKey: historyTextPromptModuleV1(input.field), ...input.prompt } }
  return { task, label: fieldLabel, mode: input.mode, text: instruction, modelCategory: HISTORY_TEXT_MODEL_CATEGORY_V1,
    authorRequest: getProjectCopy().text('/source_5f853630c994a9903f3f08ef', { p0: fieldLabel, p1: input.instruction ?? '' }) }
}

export async function prepareMcpWorldOriginRunStart(owner: Owner, input: Start) {
  const { selected, channel, head } = await readSource(owner, input)
  if (isMasterCopilotScopeBusy(channel.scopeKey)) throw changed()
  let setup
  try {
    switch (selected.kind) {
      case 'text': setup = prepareTextTask(selected.input); break
      case 'event': setup = prepareMcpHistoryEventTask(selected.input, selected.source); break
      case 'keyword': setup = await prepareMcpHistoryKeywordTask(selected.input, selected.source); break
      case 'power': setup = prepareMcpPowerTask(selected.input, selected.source); break
    }
  }
  catch (error) {
    if (error instanceof McpActionError) throw error
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_82da37b6b030a64581ea334e', 'The native authoring request is invalid.'))
  }
  const { config } = resolveRequestConfig(useAIConfigStore.getState().config, { category: setup.modelCategory })
  if (!isAIConfigReady(config)) throw new McpActionError('conflict', new ProjectCopyText('/source_e1cc07fe9b3a66b5993b029f', 'Set a model for this native drafting task in StoryForge.'))
  if (!usePromptStore.getState().loaded) await usePromptStore.getState().init()
  const plan = await createMasterAgentPlan({ projectId: channel.scope.projectId, scope: channel.scope, worldGroupId: channel.worldGroupId,
    conversationId: channel.conversationId, request: setup.authorRequest, pinnedTask: setup.task }).catch(error => {
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_695d361db87a45be5b63b653', 'The native authoring prompt is invalid.'))
  })
  const review: McpWorldOriginRunReview = { action: 'start', kind: selected.kind, label: setup.label, mode: setup.mode, group: channel.groupName,
    text: setup.text, template: plan.tasks[0]?.promptExecution?.template.name, ...('prompt' in input && { prompt: input.prompt }),
    ...('references' in setup && { references: setup.references }), ...('count' in setup && { count: setup.count }),
    ...('power' in setup && { power: setup.power }) }
  return { kind: selected.kind, channel, head, plan, request: setup.authorRequest, modelCategory: setup.modelCategory, review }
}

export type WorldOriginRunStartReview = Awaited<ReturnType<typeof prepareMcpWorldOriginRunStart>>

function writer(auth: McpAuthorization) {
  return async (transaction?: Parameters<typeof guardMcpTransaction>[1]) => {
    if (transaction) guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
  }
}

async function withWorldOriginRun<T>(channel: Channel, auth: McpAuthorization,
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

export async function startMcpWorldOriginRun(owner: Owner, auth: McpAuthorization, input: Start, prepared: WorldOriginRunStartReview,
  model: Model | undefined, operationId: string, onRunPrepared: (runId: number) => Promise<void>,
): Promise<McpResult> {
  return withWorldOriginRun(prepared.channel, auth, async (signal, bindRun) => {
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

async function runReview(run: NativeRun, action: McpWorldOriginRunReview['action'], text?: string): Promise<McpWorldOriginRunReview> {
  const { selection, candidate } = run
  const review = { action, kind: selection.kind, group: run.channel.groupName, runId: run.snapshot.run.id, text }
  switch (selection.kind) {
    case 'text': return { ...review, label: historyTextLabelsV1(getLang())[selection.request.field], mode: selection.request.mode }
    case 'event': {
      const snapshot = candidate ? parseHistoryEventCreationSnapshotV1(candidate.payload.baseSnapshot) : undefined
      return { ...review, label: selection.request.mode === 'refine' ? getProjectCopy().text('/source_3c3bc8201b969de3827ca583') : getProjectCopy().text('/source_df1b89e9a0663185766d5b39'), mode: selection.request.mode,
        references: snapshot ? describeMcpHistoryEventReferences(snapshot.request, snapshot.baseline.events) : undefined }
    }
    case 'keyword': return { ...review, label: historyKeywordRunMetadata(selection.request).label, mode: describeHistoryKeywordRun(selection.request).mode,
      references: candidate ? keywordCandidateReferences(selection.request, candidate.payload.baseSnapshot) : undefined }
    case 'power': {
      const power = candidate ? await reviewMcpPowerCandidate(candidate.payload.baseSnapshot, action === 'edit' ? text : candidate.draft)
        .catch(() => reviewMcpPowerCandidate(candidate.payload.baseSnapshot)) : undefined
      return { ...review, label: powerAuthoringLabelV1(selection.request.target), mode: 'power', power }
    }
  }
}

export async function readMcpWorldOriginRunPart(owner: Owner, kind: WorldOriginRunKind, input: Read) {
  const run = await readRun(owner, kind, input.runId, input.expectedLastSequence)
  const { part } = input
  if (part.kind === 'candidate') {
    if (!run.candidate || run.step?.candidateHash !== part.candidateHash) throw changed()
    return { review: await runReview(run, 'candidate'), content: run.candidate.draft }
  }
  if (!responseArtifacts(run.snapshot).some(item => item.hash === part.artifactHash)) throw mcpUnavailable()
  const native = await readAgentRunArtifactExactV1({ projectId: run.channel.scope.projectId, artifactKind: 'raw-response', contentHash: part.artifactHash })
  const record = JSON.parse(native) as { version?: unknown; raw?: unknown }
  if (record.version !== 'creation-model-response-v1' || typeof record.raw !== 'string') throw mcpUnavailable()
  return { review: await runReview(run, 'response', part.artifactHash), content: record.raw }
}

async function readChange(owner: Owner, kind: WorldOriginRunKind, input: Change) {
  const run = await readRun(owner, kind, input.runId, input.expectedLastSequence)
  const { change } = input
  if ('candidateHash' in change) {
    let powerEffects: Awaited<ReturnType<typeof previewMcpPowerFactEffects>> | undefined
    if (!run.candidate || run.step?.candidateHash !== change.candidateHash
      || (run.step.status !== 'awaiting_confirmation' && !(change.kind === 'reject' && run.step.status === 'stale'))) throw changed()
    if (change.kind === 'edit') {
      if (change.draft === run.candidate.draft) throw new McpActionError('invalid_input', new ProjectCopyText('/source_1b5e119951697fc1d5904f3f', 'Enter a changed candidate.'))
      try {
        if (run.selection.kind === 'event') parseHistoryEventCandidatesV1(change.draft, run.selection.request)
        else if (run.selection.kind === 'keyword') validateMcpHistoryKeywordDraft(run.selection.request, change.draft)
        else if (run.selection.kind === 'power') await reviewMcpPowerCandidate(run.candidate.payload.baseSnapshot, change.draft, true)
        else parseHistoryTextOutputV1(change.draft, run.selection.request)
      } catch (error) { throw new McpActionError('invalid_input', run.selection.kind === 'power' && error instanceof Error
        ? error.message : new ProjectCopyText('/source_088f1de7581e47e5292b47fd', 'Supply the original candidate JSON fields and identities.')) }
    }
    if (change.kind === 'adopt') {
      const { baseSnapshot } = run.candidate.payload
      const entry = { scope: run.channel.scope, worldGroupId: run.channel.worldGroupId, draft: run.candidate.draft }
      try {
        if (run.selection.kind === 'event') await assertHistoryEventCandidateReadyV1({ ...entry, snapshot: parseHistoryEventCreationSnapshotV1(baseSnapshot) })
        else if (run.selection.kind === 'keyword') await assertMcpHistoryKeywordCandidateReady(run.selection.request, entry, baseSnapshot)
        else if (run.selection.kind === 'power') powerEffects = await assertMcpPowerCandidateReady(owner, entry.worldGroupId, baseSnapshot, entry.draft)
        else await assertHistoryTextCandidateReadyV1({ ...entry, snapshot: parseHistoryTextSnapshotV1(baseSnapshot) })
      } catch (error) { throw new McpActionError('conflict', error instanceof Error ? error.message : changed().message) }
    }
    const review = await runReview(run, change.kind, change.kind === 'edit' ? change.draft : run.candidate.draft)
    if (review.power && powerEffects) review.power = { ...review.power, facts: powerEffects.facts }
    return { run, review, stopToken: undefined, powerEffectsHash: powerEffects?.hash }
  }
  if (run.candidate || !interruptibleStates.includes(run.snapshot.projection.state)) throw changed()
  const stopToken = change.kind === 'stop' ? masterCopilotStopTokenV1(run.channel.scopeKey, input.runId) : undefined
  if (change.kind === 'stop' && !stopToken) throw changed()
  if (change.kind === 'resume' && (unknownResponse(run.snapshot)
    || await findResumableMasterAgentRunV1({ scope: run.channel.scope, conversationId: run.channel.conversationId! }) !== input.runId)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_5106d54d9ff1ee50b0017ce3', 'The original model request cannot be safely resumed. Check the run evidence or end it.'))
  }
  return { run, stopToken, review: await runReview(run, change.kind), powerEffectsHash: undefined }
}

export async function prepareMcpWorldOriginRunChange(owner: Owner, kind: WorldOriginRunKind, input: Change) {
  const { run, stopToken, review, powerEffectsHash } = await readChange(owner, kind, input)
  if (input.change.kind !== 'stop' && isMasterCopilotScopeBusy(run.channel.scopeKey)) throw changed()
  const modelCategory = input.change.kind === 'resume' ? worldOriginRunModelCategory(run.selection) : undefined
  return { review, stopToken, modelCategory, powerEffectsHash }
}

function worldOriginRunModelCategory(selection: RunRequest) {
  switch (selection.kind) {
    case 'text': return HISTORY_TEXT_MODEL_CATEGORY_V1
    case 'event': return historyEventModelCategoryV1(selection.request.mode)
    case 'keyword': return historyKeywordRunMetadata(selection.request).modelCategory
    case 'power': return POWER_AUTHORING_CATEGORY
  }
}

export type WorldOriginRunChangeReview = Awaited<ReturnType<typeof prepareMcpWorldOriginRunChange>>

async function executionResult(run: NativeRun): Promise<McpResult> {
  const result = await describe(run)
  if (result.candidate) return { state: 'candidate_ready', result }
  if (result.state === 'cancelled') return { state: 'cancelled', result }
  if (result.state === 'failed') return { state: 'failed', result }
  return { state: 'needs_verification', result }
}

export async function recoverMcpWorldOriginRun(owner: Owner, kind: WorldOriginRunKind, runId: number, operationId: string, change?: WorldOriginRunRecovery): Promise<McpResult | undefined> {
  const run = await readRun(owner, kind, runId)
  if (change === undefined) return executionResult(run)
  const { action, sequence } = change
  const operationFingerprint = await fingerprint(operationId, kind)
  if (action === 'stop') {
    const cancellation = run.snapshot.events.find(event => event.type === 'run.cancelled' && event.sequence > sequence
      && event.payload.reason === 'master_agent_aborted' && event.payload.operationFingerprint === operationFingerprint)
    if (cancellation) return { state: 'completed', result: { runId, requested: 'stop', state: 'cancelled', cancellationSequence: cancellation.sequence,
      unknownResponse: unknownResponse(run.snapshot) } }
    if (run.candidate) return { state: 'conflict', message: 'The original candidate became ready before a matching cancellation was recorded.', result: await describe(run) }
    return undefined
  }
  if (action === 'end') return run.snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.operationFingerprint === operationFingerprint)
    ? { state: 'cancelled', result: await describe(run) } : undefined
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
  const result = { ...await describe(run), action, authorEventId: proof.id!, appliedCandidateHash: stored.candidateHash ?? run.step?.candidateHash }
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
  if (run.selection.kind === 'power') {
    const readback = await readMcpPowerRunResult(owner, run.channel.worldGroupId, candidate.payload.baseSnapshot, candidate.draft)
    return { state: 'committed', result: { ...result, ...readback } }
  }
  const liveStateMatches = await historyTextCandidateMatchesBusinessV1({ scope: run.channel.scope, worldGroupId: run.channel.worldGroupId,
    snapshot: parseHistoryTextSnapshotV1(candidate.payload.baseSnapshot), draft: candidate.draft }).catch(() => false)
  return { state: 'committed', result: { ...result, liveStateMatches } }
}

export async function changeMcpWorldOriginRun(owner: Owner, auth: McpAuthorization, kind: WorldOriginRunKind, input: Change, prepared: WorldOriginRunChangeReview,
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
  return withWorldOriginRun(channel, auth, async (signal, bindRun) => {
    const { run: current, powerEffectsHash } = await readChange(owner, kind, input)
    if (powerEffectsHash !== prepared.powerEffectsHash) throw changed()
    const scope = current.channel.scope
    const assertCommitAuthority = writer(auth)
    const operationFingerprint = await fingerprint(operationId, kind)
    if (change.kind === 'end') {
      await appendAgentRunEventV1({ scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence, type: 'run.cancelled',
        payload: { reason: kind === 'power' ? 'author-ended-power-drafting' : 'author-ended-history-drafting', operationFingerprint }, assertCommitAuthority })
    } else if (change.kind === 'resume') {
      bindRun(input.runId)
      const assertMayDispatch = async () => { signal.throwIfAborted(); await assertWorkspaceCommitAuthority(auth); await assertMcpModelUnchanged(model) }
      await assertMayDispatch()
      await runMasterWithWorldviewV2({ scope, worldGroupId: channel.worldGroupId, runId: input.runId, signal, authority: { assertMayDispatch } })
      await appendAgentEvent({ scope, projectId: scope.projectId, conversationId: channel.conversationId!, durableRunId: input.runId, kind: 'task',
        content: kind === 'power' ? getProjectCopy().text('/source_875a24941b0941ce129bcd19') : getProjectCopy().text('/source_e3a0fd5d1ee9ab83b707b994'), payload: { operationFingerprint, resumedFromSequence: input.expectedLastSequence },
        authority: { assertCommitAuthority } })
    } else {
      const candidateEventId = current.candidate!.event.id!
      const conversationId = current.channel.conversationId!
      if (readVisibleCandidateDraft(`${channel.scopeKey}:conversation:${conversationId}:candidate:${candidateEventId}`)) throw changed()
      const external: MasterAgentCandidateAuthorityV1 = { candidateHash: change.candidateHash,
        expectedLastSequence: input.expectedLastSequence, operationFingerprint, assertCommitAuthority }
      if (change.kind === 'adopt' && current.selection.kind === 'power') {
        const { payload, draft } = current.candidate!
        external.assertReviewedAdoption = async transaction => {
          const observed = await previewMcpPowerFactEffects(owner, payload.baseSnapshot, draft, transaction)
          if (observed.hash !== powerEffectsHash) throw changed()
        }
      }
      const ref = { scope, worldGroupId: channel.worldGroupId, runId: input.runId, candidateEventId, external }
      if (change.kind === 'edit') {
        await updateAgentEventCandidate(candidateEventId, scope.projectId, change.draft, scope, {
          revisionProof: { expectedCandidateHash: change.candidateHash, expectedLastSequence: input.expectedLastSequence,
            assertCommitAuthority, async recordRevision(candidateHash) {
              await appendAgentEvent({ scope, projectId: scope.projectId, conversationId, durableRunId: input.runId, kind: 'task',
                content: kind === 'power' ? getProjectCopy().text('/source_28d25ddae0b81ed752e9e303') : getProjectCopy().text('/source_2aa007c6a5f362e5abad6c7e'), payload: { candidateEventId, decision: 'revised', operationFingerprint, candidateHash } })
            } },
        })
      } else if (change.kind === 'reject') await rejectMasterWithWorldviewV2(ref)
      else {
        await adoptMasterWithWorldviewV2(ref)
        await verifyMasterWithWorldviewV2({ scope, runId: input.runId })
        if (current.selection.kind === 'power') {
          await refreshMcpPowerStores(owner.scope, channel.worldGroupId, current.selection.request.target.table).catch(() => undefined)
        }
      }
    }
    await assertWorkspaceCommitAuthority(auth)
    return await recoverMcpWorldOriginRun(owner, kind, input.runId, operationId, { action: change.kind, sequence: input.expectedLastSequence })
      ?? { state: 'needs_verification' }
  })
}
