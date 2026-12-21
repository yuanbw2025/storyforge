import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments, ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { getAIConfigPresetApiKeyV1, useAIConfigStore } from '../../stores/ai-config'
import { flushCandidateDraftsV1 } from '../agent/candidate-draft-coordinator'
import { getOrCreateAgentConversation, MASTER_AUTHOR_CONVERSATION_PURPOSE, readActiveAgentConversationV1, readAgentEvents,
  type AgentConversationWriteAuthorityV1 } from '../agent/conversation-channel'
import { saveLongformPlanningSummaryV1 } from '../agent/conversations'
import { appendMasterConversationEventsV1, masterConversationPendingCandidatesV1, planMasterConversationTurnV1,
  prepareMasterConversationExecutionV1, readPendingMasterConversationPlanV1, recordMasterConversationRequestV1 } from '../agent/master-conversation-workflow'
import { bindMasterCopilotStopV1, claimMasterCopilotScope, isMasterCopilotScopeBusy, masterCopilotStopTokenV1,
  masterCopilotWorkScopeKeyV1, releaseMasterCopilotScope, stopMasterCopilotV1 } from '../agent/master-copilot-session'
import type { DomainAgentId } from '../agent/orchestrator'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { findResumableMasterAgentRunV1, formatMasterBudgetSummaryV2, runMasterWithWorldviewV2 } from '../agent/run/master-worldview-v2'
import { AgentTeamBudgetTracker } from '../agent/team-budget'
import { isMasterAgentRunWorkflowKindV1 } from '../agent/workflow-catalog'
import { AGENT_ROLE_CATEGORIES } from '../ai/task-routing'
import { assertWorkspaceContentRevisionFreshV1, captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { parseAgentEventPayload, type AgentEvent } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { hashMcpFile, type McpAttachments } from './attachments'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { checkMcpMasterAuthoringGroup } from './master-authoring'
import { assertMcpModelUnchanged, captureMcpModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Status = McpToolArguments['storyforge_longform_conversation_status']
type Run = McpToolArguments['storyforge_longform_conversation_run']
export type McpLongformConversationCommand = Extract<ParsedMcpTool, { name:
  'storyforge_longform_conversation_read' | 'storyforge_longform_conversation_send' | 'storyforge_longform_conversation_summary'
  | 'storyforge_longform_conversation_start' | 'storyforge_longform_conversation_stop' | 'storyforge_longform_conversation_resume' }>

type ConversationOperation = { operationFingerprint?: string; phase?: 'request' | 'reply' | 'started' | 'run' | 'finished' | 'stopped' | 'failed';
  type?: string; proposalEventId?: number; runId?: number }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_e978bfc40f93cb0c1c405170', 'The author conversation or production run changed. Review its current state again.'))
const fingerprintFor = (operationId: string) => hashCanonicalValue({ purpose: 'longform-conversation', operationId })
const eventPayload = (event: AgentEvent) => parseAgentEventPayload<ConversationOperation>(event, {})
const CONVERSATION_PAGE_SIZE = 30

export async function readMcpLongformConversationSnapshot(owner: Owner, worldGroupId: number | null) {
  await checkMcpMasterAuthoringGroup(owner, worldGroupId)
  const conversation = await readActiveAgentConversationV1(owner.scope, MASTER_AUTHOR_CONVERSATION_PURPOSE, worldGroupId)
  const events = conversation?.id == null ? [] : await readAgentEvents(conversation.id, owner.scope)
  const revision = await hashCanonicalValue({ scope: owner.scope, worldGroupId, conversationId: conversation?.id ?? null, events })
  return { conversation, events, revision, worldGroupId, pending: readPendingMasterConversationPlanV1(events),
    candidates: masterConversationPendingCandidatesV1(events), scopeKey: masterCopilotWorkScopeKeyV1(owner.scope, worldGroupId) }
}

const snapshotFor = readMcpLongformConversationSnapshot
type ConversationSnapshot = Awaited<ReturnType<typeof snapshotFor>>

const eventRef = (event: AgentEvent) => ({ eventId: event.id!, sequence: event.sequence, kind: event.kind, role: event.role ?? null,
  savedAt: event.createdAt, runId: event.durableRunId ?? eventPayload(event).runId ?? null })

const planRef = ({ event, plan }: NonNullable<ConversationSnapshot['pending']>) => ({ eventId: event.id!,
  taskCount: plan.tasks.length, workflow: plan.workflow.workflowId })

const head = (source: ConversationSnapshot) => source.events[source.events.length - 1]?.sequence ?? 0

export async function getMcpLongformConversation(owner: Owner, input: Status) {
  const source = await snapshotFor(owner, input.worldGroupId ?? null)
  const matching = source.events.filter(event => input.beforeSequence === undefined || event.sequence < input.beforeSequence).reverse()
  const events = matching.slice(0, CONVERSATION_PAGE_SIZE).map(eventRef)
  const conversationId = source.conversation?.id ?? null
  const latestPlan = [...source.events].reverse().find(event => eventPayload(event).runId != null || event.kind === 'candidate' && event.durableRunId != null)
  return { conversationId, worldGroupId: source.worldGroupId, revision: source.revision, lastSequence: head(source), events,
    nextBeforeSequence: matching.length > events.length ? events[events.length - 1].sequence : null,
    pendingPlan: source.pending ? planRef(source.pending) : null, candidates: source.candidates.map(eventRef),
    activeInWindow: isMasterCopilotScopeBusy(source.scopeKey), canStop: masterCopilotStopTokenV1(source.scopeKey) !== undefined,
    latestRunId: latestPlan ? eventRef(latestPlan).runId : null, resumableRunId: conversationId == null ? null
      : await resumableRun(owner, conversationId) }
}

export async function readOwnedMcpLongformConversationRun(owner: Owner, source: ConversationSnapshot, runId: number) {
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (!source.conversation?.id || snapshot.run.conversationId !== source.conversation.id
    || (snapshot.run.worldGroupId ?? null) !== source.worldGroupId || !isMasterAgentRunWorkflowKindV1(snapshot.contract.workflowKind)) throw mcpUnavailable()
  return snapshot
}

function summarizeRun(snapshot: Awaited<ReturnType<typeof readOwnedMcpLongformConversationRun>>, source: ConversationSnapshot) {
  return { runId: snapshot.run.id, state: snapshot.projection.state, lastSequence: snapshot.projection.lastSequence,
    receiptHash: snapshot.projection.terminalReceiptHash ?? null,
    steps: Object.entries(snapshot.projection.steps).map(([stepId, step]) => ({ stepId, state: step.status, attempt: step.attempt,
      candidateHash: step.candidateHash ?? null, confirmation: step.confirmation ?? null })),
    candidates: source.candidates.filter(event => event.durableRunId === snapshot.run.id).map(eventRef) }
}

async function resumableRun(owner: Owner, conversationId: number) {
  const runId = await findResumableMasterAgentRunV1({ scope: owner.scope, conversationId })
  if (!runId) return null
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => undefined)
  if (!snapshot) return null
  const lastRequests = new Map<string, number>()
  for (const event of snapshot.events) {
    if (event.type === 'model.requested') lastRequests.set(event.payload.stepId, event.payload.attempt)
    else if (event.type === 'model.responded' || event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response') {
      const { stepId, attempt } = event.payload
      if (stepId && lastRequests.get(stepId) === attempt) lastRequests.delete(stepId)
    }
  }
  return lastRequests.size ? null : runId
}

export async function getMcpLongformConversationRun(owner: Owner, input: Run) {
  const source = await snapshotFor(owner, input.worldGroupId ?? null)
  return summarizeRun(await readOwnedMcpLongformConversationRun(owner, source, input.runId), source)
}

async function conversationFile(source: ConversationSnapshot, eventId: number, signal: AbortSignal) {
  const event = source.events.find(row => row.id === eventId)
  if (!event) throw mcpUnavailable()
  const blob = new Blob([JSON.stringify({ ...eventRef(event), content: event.content, payload: JSON.parse(event.payload) }, null, 2)], { type: 'application/json' })
  return { blob, sha256: await hashMcpFile(blob, signal), filename: `storyforge-conversation-${source.conversation!.id}-${eventId}.json` }
}

export async function fingerprintMcpAuthoringRoutes() {
  const { config, taskRoutes, presets } = useAIConfigStore.getState()
  return hashCanonicalValue({ config, taskRoutes, presets: presets.map(preset => ({ id: preset.id, config: preset.config, apiKey: getAIConfigPresetApiKeyV1(preset) })) })
}

const routeFingerprint = fingerprintMcpAuthoringRoutes

async function prepareProduction(owner: Owner, source: ConversationSnapshot, roles: DomainAgentId[]) {
  const categories = [...new Set(roles.map(role => AGENT_ROLE_CATEGORIES[role] ?? AGENT_ROLE_CATEGORIES.orchestrator))]
  const models = await Promise.all(categories.map(category => captureMcpModel(category, owner.scope.projectId)))
  return { routes: await routeFingerprint(), content: await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId: source.worldGroupId }),
    models: models.map(({ model, category, provider, destination }) => ({ model, category, provider, destination })) }
}

export async function prepareMcpLongformConversation(auth: McpAuthorization, owner: Owner, command: McpLongformConversationCommand) {
  const source = await snapshotFor(owner, command.args.worldGroupId ?? null)
  const review = { title: owner.work.title, conversationId: source.conversation?.id ?? null, worldGroupId: source.worldGroupId }
  if (command.name === 'storyforge_longform_conversation_stop') {
    const token = masterCopilotStopTokenV1(source.scopeKey)
    if (!token) throw changed()
    return { action: 'stop' as const, review, token }
  }
  if (command.args.expectedRevision !== source.revision) throw changed()
  if (command.name === 'storyforge_longform_conversation_read') {
    const file = await conversationFile(source, command.args.eventId, auth.signal)
    return { action: 'read' as const, review: { ...review, artifact: { sha256: file.sha256, size: file.blob.size, filename: file.filename } } }
  }
  if (isMasterCopilotScopeBusy(source.scopeKey)) throw changed()
  if (command.name === 'storyforge_longform_conversation_summary') {
    if (source.candidates.length) throw changed()
    const summary = command.args.summary.trim()
    if (!summary) throw new McpActionError('invalid_input', new ProjectCopyText('/source_39e6520c1a27e12ac5741bc5', 'Enter an author summary.'))
    return { action: 'summary' as const, review: { ...review, text: summary } }
  }
  if (command.name === 'storyforge_longform_conversation_send') {
    const request = command.args.request.trim()
    if (request.length < 2) throw new McpActionError('invalid_input', new ProjectCopyText('/source_7950ee6814eb5459a3f51f67', 'Enter at least two characters for the author request.'))
    const model = await captureMcpModel(AGENT_ROLE_CATEGORIES.orchestrator, owner.scope.projectId)
    const content = await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId: source.worldGroupId })
    return { action: 'send' as const, model, content, review: { ...review, text: request, mode: command.args.mode.kind,
      source: command.args.mode.kind === 'discussion' ? command.args.mode.source : undefined } }
  }
  if (command.name === 'storyforge_longform_conversation_start') {
    const plan = source.pending
    if (source.candidates.length || plan?.event.id !== command.args.proposalEventId) throw changed()
    const production = await prepareProduction(owner, source, plan.plan.tasks.map(task => task.agentId))
    return { action: 'start' as const, production, review: { ...review, text: plan.plan.summary, models: production.models,
      proposal: planRef(plan), tasks: plan.plan.tasks.map(task => ({ skillId: task.skillId, instruction: task.instruction })) } }
  }
  const run = await readOwnedMcpLongformConversationRun(owner, source, command.args.runId)
  if (run.projection.lastSequence !== command.args.expectedLastSequence
    || await resumableRun(owner, source.conversation!.id!) !== run.run.id) throw changed()
  const production = await prepareProduction(owner, source, run.contract.executionBindings?.map(binding => binding.skillId.split('.')[0] as DomainAgentId) ?? [])
  return { action: 'resume' as const, production, review: { ...review, runId: run.run.id, models: production.models } }
}

export type McpLongformConversationPreparation = Awaited<ReturnType<typeof prepareMcpLongformConversation>>

function operationResult(result: object, state: McpResult['state'] = 'completed'): McpResult { return { state, result } }

export async function recoverMcpLongformConversationOperation(owner: Owner, groupId: number | null, operationId: string, knownRunId?: number) {
  const source = await snapshotFor(owner, groupId)
  const fingerprint = await fingerprintFor(operationId)
  const saved = source.events.filter(event => eventPayload(event).operationFingerprint === fingerprint)
  if (!saved.length) return undefined
  const last = saved[saved.length - 1]
  const phase = eventPayload(last).phase
  const runId = knownRunId ?? [...saved].reverse().map(event => eventPayload(event).runId).find(id => id !== undefined)
  const status = { revision: source.revision, conversationId: source.conversation?.id ?? null, savedEvents: saved.map(eventRef) }
  if (runId != null) {
    const run = summarizeRun(await readOwnedMcpLongformConversationRun(owner, source, runId), source)
    return operationResult({ ...status, ...run }, phase === 'failed' ? 'needs_verification' : phase === 'stopped' ? 'cancelled'
      : run.state === 'completed' ? 'committed' : run.candidates.length ? 'candidate_ready' : phase === 'finished' ? 'completed' : 'running')
  }
  const proposal = saved.find(event => eventPayload(event).type === 'longform-plan-draft-v1')
  return operationResult({ ...status, proposalEventId: proposal?.id ?? null }, phase === 'reply' || eventPayload(last).type === 'longform-planning-summary-v1'
    ? 'completed' : phase === 'stopped' ? 'cancelled' : phase === 'failed' ? 'failed' : 'needs_verification')
}

export async function executeMcpLongformConversation(input: { auth: McpAuthorization; owner: Owner; command: McpLongformConversationCommand;
  prepared: McpLongformConversationPreparation; operationId: string; attachments: McpAttachments; recordRun(runId: number): Promise<void> }): Promise<McpResult> {
  const { auth, owner, command, prepared } = input
  const groupId = command.args.worldGroupId ?? null
  const initial = await snapshotFor(owner, groupId)
  await assertWorkspaceCommitAuthority(auth)
  if (command.name === 'storyforge_longform_conversation_stop' && prepared.action === 'stop') {
    if (!stopMasterCopilotV1(initial.scopeKey, prepared.token)) throw changed()
    return operationResult({ conversationId: initial.conversation?.id ?? null, requested: 'stop' })
  }
  if (!('expectedRevision' in command.args) || initial.revision !== command.args.expectedRevision) throw changed()
  if (command.name === 'storyforge_longform_conversation_read' && prepared.action === 'read') {
    const file = await conversationFile(initial, command.args.eventId, auth.signal)
    if (file.sha256 !== prepared.review.artifact.sha256 || (await snapshotFor(owner, groupId)).revision !== initial.revision) throw changed()
    const attachment = await input.attachments.add(file.blob, file.filename, auth.signal, file.sha256)
    try { await assertWorkspaceCommitAuthority(auth) } catch (error) { input.attachments.release(attachment.id); throw error }
    return operationResult({ eventId: command.args.eventId, attachment })
  }
  const scopeOwner = claimMasterCopilotScope(initial.scopeKey)
  if (!scopeOwner) throw changed()
  const controller = new AbortController()
  if (prepared.action !== 'summary') bindMasterCopilotStopV1(initial.scopeKey, scopeOwner, controller)
  const signal = AbortSignal.any([controller.signal, auth.signal])
  const authority: AgentConversationWriteAuthorityV1 = { async assertCommitAuthority(transaction) {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
  } }
  const fingerprint = await fingerprintFor(input.operationId)
  try {
    await flushCandidateDraftsV1(initial.scopeKey + ':conversation:')
    const live = await snapshotFor(owner, groupId)
    if (live.revision !== initial.revision) throw changed()
    const conversation = live.conversation ?? await getOrCreateAgentConversation({ scope: owner.scope, projectId: owner.scope.projectId,
      worldGroupId: groupId, purpose: MASTER_AUTHOR_CONVERSATION_PURPOSE, assertCommitAuthority: authority.assertCommitAuthority })
    const target = { ...owner.scope, scope: owner.scope, worldGroupId: groupId, conversationId: conversation.id! }
    if (command.name === 'storyforge_longform_conversation_summary' && prepared.action === 'summary') {
      if (live.candidates.length) throw changed()
      await saveLongformPlanningSummaryV1({ ...target, summary: prepared.review.text, operationFingerprint: fingerprint,
        authority: { ...authority, expectedLastSequence: head(live) } })
    } else if (command.name === 'storyforge_longform_conversation_send' && prepared.action === 'send') {
      const timeout = AbortSignal.timeout(90_000)
      const planningSignal = AbortSignal.any([signal, timeout])
      const beforeModelDispatch = async () => {
        planningSignal.throwIfAborted()
        await assertWorkspaceCommitAuthority(auth)
        await assertMcpModelUnchanged(prepared.model)
        await assertWorkspaceContentRevisionFreshV1(prepared.content, target)
      }
      await beforeModelDispatch()
      const request = await recordMasterConversationRequestV1(target, prepared.review.text, { ...authority, expectedLastSequence: head(live) }, fingerprint)
      try {
        const drafted = await planMasterConversationTurnV1(target, { request: prepared.review.text, planningOnly: true,
          freeDiscussion: command.args.mode.kind === 'discussion', discussionSource: command.args.mode.kind === 'discussion' ? command.args.mode.source : undefined,
          readOnlyDiscussion: live.candidates.length > 0, budget: new AgentTeamBudgetTracker('service-capacity'), signal: planningSignal, beforeModelDispatch,
        }, { expectedLastSequence: request.sequence, async assertCommitAuthority(transaction) {
          planningSignal.throwIfAborted()
          await authority.assertCommitAuthority(transaction)
        } }, fingerprint)
        if (!drafted.published) throw new ProjectCopyError('/source_0eb0c70a1c982ab9a542e2bb', 'The native discussion did not return a saved reply.')
      } catch (error) {
        await assertWorkspaceCommitAuthority(auth)
        const stopped = planningSignal.aborted
        await appendMasterConversationEventsV1(target, [{ kind: stopped ? 'message' : 'error', role: 'assistant',
          content: timeout.aborted ? getProjectCopy().text('/source_57e35f5857989683da447a16')
            : stopped ? getProjectCopy().text('/source_8534500a8b3fdbe90d7e72b2') : getProjectCopy().text('/source_5ef22d345488a323de5d08a1'),
          payload: { operationFingerprint: fingerprint, phase: stopped ? 'stopped' : 'failed' } }], authority)
        if (error instanceof McpActionError && !stopped) throw error
      }
    } else if ((command.name === 'storyforge_longform_conversation_start' && prepared.action === 'start')
      || (command.name === 'storyforge_longform_conversation_resume' && prepared.action === 'resume')) {
      const assertMayDispatch = async () => {
        signal.throwIfAborted()
        await assertWorkspaceCommitAuthority(auth)
        if (prepared.production.routes !== await routeFingerprint()) throw changed()
        await assertWorkspaceContentRevisionFreshV1(prepared.production.content, target)
      }
      await assertMayDispatch()
      const plan = command.name === 'storyforge_longform_conversation_start' && live.pending?.event.id === command.args.proposalEventId
        ? await prepareMasterConversationExecutionV1(target, live.pending.plan, { confirmed: true, recordConfirmationMessage: true,
          proposalEventId: command.args.proposalEventId, operationFingerprint: fingerprint, authority: { ...authority, expectedLastSequence: head(live) } }) : undefined
      let runId: number | undefined
      const recordRun = async (id: number) => {
        runId = id
        await input.recordRun(id)
        await appendMasterConversationEventsV1(target, [{ kind: 'task', content: getProjectCopy().text('/source_0f6c2c1867e1c822b5217bf3'), durableRunId: id,
          payload: { operationFingerprint: fingerprint, phase: 'run', runId: id } }], authority)
      }
      if (command.name === 'storyforge_longform_conversation_resume') {
        const current = await readOwnedMcpLongformConversationRun(owner, live, command.args.runId)
        if (current.projection.lastSequence !== command.args.expectedLastSequence || await resumableRun(owner, conversation.id!) !== current.run.id) throw changed()
        await recordRun(current.run.id)
      } else if (!plan) throw changed()
      try {
        const durable = await runMasterWithWorldviewV2({ ...target, plan, runId, signal, authority: { assertMayDispatch, onRunPrepared: recordRun } })
        await appendMasterConversationEventsV1(target, [{ kind: 'message', role: 'assistant', durableRunId: durable.runId,
          content: getProjectCopy().text('/source_163080d228e512dedd9d105e', { p0: durable.candidates.length, p1: formatMasterBudgetSummaryV2(durable.budgetEvidence) }),
          payload: { operationFingerprint: fingerprint, phase: 'finished', runId: durable.runId } }], authority)
      } catch (error) {
        await assertWorkspaceCommitAuthority(auth)
        const stopped = signal.aborted
        await appendMasterConversationEventsV1(target, [{ kind: stopped ? 'message' : 'error', role: 'assistant',
          content: stopped ? getProjectCopy().text('/source_8bc9dd351e7233cfca85830e') : getProjectCopy().text('/source_11ed64525bca9f45c276ea48'),
          ...(runId !== undefined && { durableRunId: runId }), payload: { operationFingerprint: fingerprint, phase: stopped ? 'stopped' : 'failed', runId } }], authority)
        if (error instanceof McpActionError && !stopped) throw error
      }
    } else throw mcpUnavailable()
  } finally {
    releaseMasterCopilotScope(initial.scopeKey, scopeOwner)
  }
  const result = await recoverMcpLongformConversationOperation(owner, groupId, input.operationId)
  await assertWorkspaceCommitAuthority(auth)
  if (!result) throw new ProjectCopyError('/source_f4cdd348d6617404aa6a78fa', 'The native conversation proof is unavailable.')
  return result
}
