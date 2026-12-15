import { db } from '../db/schema'
import { getLang } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ownedMasterMessageV1 } from '../../i18n/master-message-presentation'
import { parseAgentEventPayload, type AgentEvent } from '../types'
import { scopeTransactionTables } from '../workspace/scope'
import { appendAgentEvent, type AgentConversationWriteAuthorityV1 } from './conversation-channel'
import { persistLongformContinuationV1 } from './longform-stage-queue'
import { createMasterAgentPlan, type MasterAgentPlan } from './orchestrator'
import { admitPreparedMasterPlanV2 } from './run/master-worldview-v2'
import { isWorkAgentRunScopeV1, type AgentRunOwnerScopeV1 } from './run/owner-scope'

type ConversationTarget = { projectId: number; conversationId: number; worldGroupId: number | null; scope?: AgentRunOwnerScopeV1 }
type ConversationEventInput = Omit<Parameters<typeof appendAgentEvent>[0], keyof ConversationTarget | 'authority'>
type PlannerOptions = Omit<Parameters<typeof createMasterAgentPlan>[0], keyof ConversationTarget>

export function readPendingMasterConversationPlanV1(events: readonly AgentEvent[]) {
  for (let index = events.length - 1; index >= 0; index--) {
    const event = events[index]
    if (event.kind === 'message' && event.role === 'user') return null
    if (event.kind !== 'plan') continue
    const payload = parseAgentEventPayload<{ type?: string; plan?: MasterAgentPlan }>(event, {})
    if (payload.type === 'longform-plan-started-v1' || payload.type === 'longform-planning-summary-v1') return null
    if (payload.type === 'longform-plan-draft-v1') return payload.plan?.tasks?.length ? { plan: payload.plan, event } : null
  }
  return null
}

export function masterConversationPendingCandidatesV1(events: readonly AgentEvent[]) {
  const resolved = new Set(events.filter(event => event.kind === 'confirmation')
    .map(event => parseAgentEventPayload<{ candidateEventId?: number }>(event, {}).candidateEventId))
  return events.filter(event => event.kind === 'candidate' && event.id != null && !resolved.has(event.id))
}

export async function appendMasterConversationEventsV1(target: ConversationTarget, events: readonly ConversationEventInput[],
  authority?: AgentConversationWriteAuthorityV1) {
  const append = async () => {
    const saved: AgentEvent[] = []
    let expectedLastSequence = authority?.expectedLastSequence
    for (const event of events) {
      const row = await appendAgentEvent({ ...target, ...event,
        authority: authority && { assertCommitAuthority: authority.assertCommitAuthority, expectedLastSequence } })
      saved.push(row)
      if (expectedLastSequence !== undefined) expectedLastSequence = row.sequence
    }
    return saved
  }
  return authority ? db.transaction('rw', scopeTransactionTables(db.agentConversations, db.agentEvents, db.worldGroups, db.agentRuns), append) : append()
}

export async function recordMasterConversationRequestV1(target: ConversationTarget, request: string,
  authority?: AgentConversationWriteAuthorityV1, operationFingerprint?: string) {
  const [event] = await appendMasterConversationEventsV1(target, [{ kind: 'message', role: 'user', content: request,
    ...(operationFingerprint && { payload: { operationFingerprint, phase: 'request' } }) }], authority)
  return event
}

export async function planMasterConversationTurnV1(target: ConversationTarget, options: PlannerOptions,
  authority?: AgentConversationWriteAuthorityV1, operationFingerprint?: string) {
  const locale = options.instructionLocale ?? getLang()
  const plan = await createMasterAgentPlan({ ...target, ...options, instructionLocale: locale })
  if (options.signal?.aborted) throw new DOMException(getProjectCopy(locale).text('/source_6e2635c2cec9a202b43db317'), 'AbortError')
  if (!options.planningOnly && plan.phase !== 'proposal' && plan.tasks.length > 0) return { plan, published: false as const }
  const record = operationFingerprint ? { operationFingerprint } : {}
  const events = await appendMasterConversationEventsV1(target, [
    ...(!options.freeDiscussion ? [{ kind: 'plan' as const, content: plan.summary, payload: { type: 'longform-plan-draft-v1', plan, ...record } }] : []),
    { kind: 'message', role: 'assistant', content: plan.summary,
      payload: { kind: options.freeDiscussion ? 'free-discussion' : 'planning-reply', phase: 'reply', ...record } },
  ], authority)
  return { plan, published: true as const, events }
}

export async function prepareMasterConversationExecutionV1(target: ConversationTarget, reviewedPlan: MasterAgentPlan, options: {
  confirmed: boolean; proposalEventId?: number; operationFingerprint?: string; authority?: AgentConversationWriteAuthorityV1;
  instructionLocale?: LangCode
  planStartMessage?: string
  recordConfirmationMessage?: boolean
}) {
  const locale = options.instructionLocale ?? getLang()
  const { phase: _proposal, ...plan } = reviewedPlan
  const stages = await admitPreparedMasterPlanV2(plan)
  const { current, remaining } = stages
  const pending = async () => {
    let sequence = options.authority?.expectedLastSequence
    if (options.confirmed) {
      const confirmed = await appendMasterConversationEventsV1(target, [
        ...(options.recordConfirmationMessage ? [{ kind: 'message' as const, role: 'user' as const, content: getProjectCopy(locale).text('/source_7b05752ce0d9bbfd9fd9b148') }] : []),
        { kind: 'plan', content: options.planStartMessage ?? getProjectCopy(locale).text('/source_34c1a6a760229148ad40bea3'), payload: { type: 'longform-plan-started-v1',
          ...(options.proposalEventId !== undefined && { proposalEventId: options.proposalEventId }),
          ...(options.operationFingerprint && { operationFingerprint: options.operationFingerprint, phase: 'started' }) } },
      ], options.authority)
      sequence = confirmed[confirmed.length - 1].sequence
    }
    if (remaining && target.scope && isWorkAgentRunScopeV1(target.scope)) {
      sequence = (await persistLongformContinuationV1(target.scope, target.conversationId, current, remaining)).sequence
    }
    return appendMasterConversationEventsV1(target, [
      { kind: 'plan', content: current.summary, payload: current },
      { kind: 'message', role: 'assistant', ...ownedMasterMessageV1(locale, [
        { key: 'systemPlanExecuting', params: { summary: current.summary, count: current.tasks.length } },
      ]) },
    ], options.authority && { ...options.authority, expectedLastSequence: sequence })
  }
  if (options.authority) {
    await db.transaction('rw', scopeTransactionTables(db.agentConversations, db.agentEvents, db.worldGroups, db.agentRuns), async transaction => {
      await options.authority!.assertCommitAuthority(transaction)
      await pending()
    })
  } else await pending()
  return current
}
