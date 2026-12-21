import type { LangCode } from '../../i18n/catalog'
import { getLang } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {chatCanFollowThreadV1} from './narrative-thread-followup'
import {chatNewTurnAllowanceV1, chatPreparedTurnAllowanceV1, chatSituationAndActionAllowanceV1} from './narrative-budget'
import {resolveChatTurnAudienceV1} from './narrative-audience'
import {chatTurnActionLimitV1} from './narrative-contract'
import {chatCanActInTurnV1, chatCanRespondAfterClosureV1, chatHasUnfinishedGoalV1, createChatScheduledDirectionV1, nextChatScheduledActorV1, type ChatSchedulingModeV1} from './narrative-scheduling'
import { assertInstanceBinding } from '../product/runtime-instances'
import {db} from '../db/schema'
import {readInstanceAgentRunV1} from '../agent/run/event-store'
import type { AIConfig, CharacterInteractionRuntimeState, ProductRuntimeSession, WorkspaceScope } from '../types'
import type { ChatNarrativeTriggerV1 } from '../types/chat-narrative'
import { adoptInteractionRuntimeCandidateV1, generateInteractionRuntimeCandidateV1, type InteractionRuntimeGenerationInputV1 } from './harness'
import { requestChatNarrativeTriggerV1 } from './narrative-actions'
import {chatHasPendingPlayerFollowupV1, chatHasPendingTurnSettlementV1, chatSituationConstructionBlockedV1, chatSituationConstructionRequestV1} from './narrative-progression'
import {isImportedCompletedInteractionRunV1, readResumableInteractionRunsV1} from './runtime-run-recovery'
import { readProductRuntimeState, readProductRuntimeStateVersion, requestChatNarrativeTrigger } from './runtime-api'

export type ChatPlayerTriggerV1 = Exclude<ChatNarrativeTriggerV1, 'player-seed'>
type OnRunCreated = InteractionRuntimeGenerationInputV1['onRunCreated']

interface ChatTurnCandidateHost {
  assertModelDispatchAuthority: NonNullable<InteractionRuntimeGenerationInputV1['assertModelDispatchAuthority']>
}

type ResumeTurnSelection = {
  scope: WorkspaceScope; sessionId: number; expectedSequence: number; participantKey?: string
  candidateOnly?: { stateHash: string; triggerSequence: number }
}

type NewTurnSelection = {
  scope: WorkspaceScope; sessionId: number; kind: ChatPlayerTriggerV1; expectedSequence: number
  replyToSequence?: number; participantKey?: string; actionLimit?: number; settleSituation?: true
  audienceKeys?: string[] | null; schedulingMode?: ChatSchedulingModeV1; compare?: boolean
  candidateOnly?: { stateHash: string }
}

/** Never infer acceptance of a suggestion from continuing or returning to chat. */
function turnObjective(kind: ChatPlayerTriggerV1, locale: LangCode): string {
  const copy = getProjectCopy(locale)
  switch (kind) {
    case 'scene-start': return copy.text('/source_73f40999d82087e1a4782f9d')
    case 'player-response': return copy.text('/source_f99930b17aabf1ada80e5343')
    case 'continue': return copy.text('/source_4ede85e311ae05fd688e123e')
    case 'return': return copy.text('/source_54b6615683aa0784ae321b04')
  }
}

/** Read-only recovery view. It never grants a new trigger or resets its limits. */
export interface ChatNarrativeTurnResumeV1 {
  triggerSequence: number
  actorKey: string | null
  remainingActions: number
  blockedReason: string | null
  blockedError?: SfProjectCopyError
  schedulingMode?: Exclude<ChatSchedulingModeV1, 'manual'>
  pendingSituation?: true
}

export async function readChatNarrativeTurnResumeV1(scope: WorkspaceScope, sessionId: number, state: CharacterInteractionRuntimeState): Promise<ChatNarrativeTurnResumeV1 | null> {
  await assertInstanceBinding(sessionId, scope)
  const story = state.chatNarrative, trigger = story?.triggers.slice(-1)[0]
  if (!state.activeScene || !story || story.pendingEdit || trigger?.status !== 'ready') return null
  const lastAction = trigger.actionSequences.slice(-1)[0]
  const settlement = chatHasPendingTurnSettlementV1(state)
  const constructingSeed = chatSituationConstructionRequestV1(state)?.origin === 'player-request'
  const actorKey = settlement ? story.pendingSituation!.actorKey : trigger.direction?.scheduling && !constructingSeed ? nextChatScheduledActorV1(state, trigger)
    : trigger.direction?.actorKey ?? (lastAction == null ? null : state.messages.find(m => m.eventSequence === lastAction && m.role === 'character')?.speakerKey ?? null)
  const remainingActions = Math.max(0, chatTurnActionLimitV1(story.permissions, trigger) - trigger.actionSequences.length)
  const onlyPausedAfterAction = !trigger.direction?.scheduling && !settlement && !constructingSeed
    && lastAction != null && !!actorKey && chatHasUnfinishedGoalV1(state, actorKey)
    && !chatCanActInTurnV1(state, actorKey, trigger)
  const view = {triggerSequence: trigger.requestedSequence, actorKey, remainingActions, blockedReason: null as string | null,
    ...(settlement ? {pendingSituation: true as const} : {}),
    ...(trigger.direction?.scheduling ? {schedulingMode: trigger.direction.scheduling.mode} : {})}
  const blocked = (blockedError: SfProjectCopyError) => ({...view, blockedReason: blockedError.message, blockedError})
  if (!onlyPausedAfterAction && (!remainingActions && !settlement || state.remainingDirectorBudget < chatPreparedTurnAllowanceV1(state, actorKey))) return blocked(new SfProjectCopyError('/source_3b91018999e063edf925bd2f', '本轮剩余额度不足，不能继续生成。'))
  if (trigger.direction?.scheduling && !actorKey) return blocked(new SfProjectCopyError('/source_32e4145e4efed3c7a6137d43', '本轮已没有可继续行动的角色，无需补齐。'))
  if (!trigger.direction?.scheduling && lastAction != null && !actorKey) return blocked(new SfProjectCopyError('/source_632875c980faa3fe4f5eb600', '本轮原角色消息不完整，不能推定由谁继续。'))
  if (!settlement && !constructingSeed && actorKey && !chatHasUnfinishedGoalV1(state, actorKey) && !chatHasPendingPlayerFollowupV1(state, actorKey) && !chatCanRespondAfterClosureV1(state, actorKey, trigger) && !chatCanFollowThreadV1(state, actorKey, trigger)) return blocked(new SfProjectCopyError('/source_08646fe40adaf365dde5722e', '本轮角色的目标已经结束，无需补齐行动。'))
  if (story.pendingSituation && (trigger.direction?.scheduling || story.pendingSituation.actorKey === actorKey)
    && chatSituationConstructionBlockedV1(state)) return blocked(new SfProjectCopyError('/source_56c44bfdf6c9dcb31c871ffb', '本轮已经发展过一次局面。新的角色方向需在下一轮明确继续。'))
  const [rows, events] = await Promise.all([
    db.agentRuns.where('productRuntimeSessionId').equals(sessionId).toArray(),
    db.productRuntimeEvents.where('sessionId').equals(sessionId).toArray(),
  ])
  for (const row of rows) {
    const contract = JSON.parse(row.contractJson)
    if (contract.scope?.runtime?.baseSequence < trigger.requestedSequence
      || !contract.executionBindings?.some((binding: {skillId?: string}) => ['character.chat-narrative-action', 'character.chat-narrative-options', 'character.chat-situation-construction', 'character.chat-action-revision'].includes(binding.skillId ?? ''))) continue
    const snapshot = await readInstanceAgentRunV1(scope, row.id!)
    if (isImportedCompletedInteractionRunV1(snapshot, events)) continue
    const adopted = snapshot.events.find(event => event.type === 'runtime.candidate.adopted')
    if (snapshot.projection.state === 'completed' && adopted?.type === 'runtime.candidate.adopted' && adopted.payload.commandIds.length
      && adopted.payload.commandIds.every(id => events.some(event => event.commandId === id && event.sequence > adopted.payload.baseSequence && event.sequence <= adopted.payload.resultingSequence))) continue
    const unknown = snapshot.events.some(event => event.type === 'model.requested'
      && !snapshot.events.some(response => response.type === 'evidence.artifact.recorded' && response.payload.artifactKind === 'raw-response' && response.payload.stepId === event.payload.stepId))
    return blocked(unknown
      ? new SfProjectCopyError('/source_cdce5dc48cc135a8414f9802', `本轮调用结果未知（运行 #${row.id}），补齐不会重发。请先处理原运行；需要新尝试时明确开始下一轮，原调用可能已经计费。`, {p0: String(row.id)})
      : new SfProjectCopyError('/source_a2738e2b20fb4eff0e56677f', `本轮有尚未采用、失败或取消的运行 #${row.id}。请先恢复已有候选；需要新尝试时明确开始下一轮。`, {p0: String(row.id)}))
  }
  // Inspect durable runs first: an earlier extra call may still be failed,
  // unknown or awaiting adoption. No-active-goal inference must not hide it.
  return onlyPausedAfterAction ? null : view
}

export async function prepareChatNarrativeTurnResumeV1(input: ResumeTurnSelection) {
  await assertInstanceBinding(input.sessionId, input.scope)
  const state = await readProductRuntimeState(input.sessionId)
  if (state.lastSequence !== input.expectedSequence || !state.interaction) throw new SfProjectCopyError("/source_7904d6efe92561a7c3f8d76b", '当前情境已变化，请刷新后继续。')
  const view = await readChatNarrativeTurnResumeV1(input.scope, input.sessionId, state.interaction)
  if (!view) throw new SfProjectCopyError("/source_cd7277495061e1925089f3c0", '当前没有可以补齐的未完成轮次。')
  if (view.blockedReason) throw view.blockedError ?? new Error(view.blockedReason)
  if (!view.schedulingMode && view.actorKey && input.participantKey && input.participantKey !== view.actorKey) throw new SfProjectCopyError("/source_712f4443d00311456dc531b9", '补齐本轮须沿用原行动角色；换角色请开始下一轮。')
  const trigger = state.interaction.chatNarrative!.triggers.slice(-1)[0]!
  const actor = view.schedulingMode || chatSituationConstructionRequestV1(state.interaction)?.origin === 'player-request'
    ? view.actorKey ?? input.participantKey ?? null : actorFor(state.interaction, trigger.kind === 'player-seed' ? 'continue' : trigger.kind, view.actorKey ?? input.participantKey)
  if (!actor) throw new SfProjectCopyError("/source_b79ad32c24642fa303b49096", '角色当前目标已经结束，无需补齐行动。')
  if (state.interaction.remainingDirectorBudget < chatPreparedTurnAllowanceV1(state.interaction, actor, !!input.candidateOnly)) throw new SfProjectCopyError("/source_3b91018999e063edf925bd2f", '本轮剩余额度不足，不能继续生成。')
  const version = await readProductRuntimeStateVersion(input.sessionId)
  if (version.sequence !== input.expectedSequence || input.candidateOnly &&
    (input.candidateOnly.stateHash !== version.stateHash || input.candidateOnly.triggerSequence !== trigger.requestedSequence)) {
    throw new SfProjectCopyError("/source_7904d6efe92561a7c3f8d76b", '当前情境已变化，请刷新后继续。')
  }
  if (input.candidateOnly) assertChatCompareReadyV1(state.interaction, actor)
  const request = chatSituationConstructionRequestV1(state.interaction, actor)
  return { actor, trigger, request, remainingDirectorBudget: state.interaction.remainingDirectorBudget }
}

/** Continue only the unspent part of the existing authorized turn. Failed or
 * unknown attempts require a new explicit trigger, never a hidden resend. */
export async function resumeChatNarrativeTurnV1(input: ResumeTurnSelection & {
  aiConfig: AIConfig; situationAiConfig?: AIConfig; signal?: AbortSignal; onRunCreated?: OnRunCreated
  candidateOnly?: NonNullable<ResumeTurnSelection['candidateOnly']> & ChatTurnCandidateHost
}): Promise<void> {
  const instructionLocale = getLang()
  if (input.signal?.aborted) throw new SfProjectCopyError('/source_e646466e8ed3375a529e32f2', '角色行动已取消。')
  const { actor, trigger, request, remainingDirectorBudget } = await prepareChatNarrativeTurnResumeV1(input)
  if (request?.origin === 'player-request') {
    if (remainingDirectorBudget < chatSituationAndActionAllowanceV1()) throw new SfProjectCopyError("/source_b261456f3b625c5e6c081a1e", '当前预算不足以构建、审查并演绎新情境。')
    const generated = await generateInteractionRuntimeCandidateV1({instructionLocale, scope: input.scope, productRuntimeSessionId: input.sessionId,
      skillId: 'character.chat-situation-construction', participantKey: 'player', narrativeTriggerSequence: trigger.requestedSequence,
      objective: getProjectCopy(instructionLocale).text('/source_2c65c389c9b4f2ff1dd79dbe'),
      aiConfig: input.situationAiConfig ?? input.aiConfig, signal: input.signal, onRunCreated: input.onRunCreated})
    if (input.signal?.aborted) return
    await adoptInteractionRuntimeCandidateV1({scope: input.scope, runId: generated.snapshot.run.id})
  }
  await performPreparedTurn({...input, instructionLocale, actor, triggerSequence: trigger.requestedSequence, compare: !!input.candidateOnly,
    ...(input.candidateOnly && { expectedSaveHead: { sequence: input.expectedSequence, stateHash: input.candidateOnly.stateHash } }),
    objective: trigger.kind === 'player-seed' ? getProjectCopy(instructionLocale).text('/source_6958d3c18bd254fc314d5aea') : turnObjective(trigger.kind, instructionLocale)})
}

/** Active run IDs only; an interrupted call with unknown outcome is not a retry instruction. */
export async function readPendingChatNarrativeRunsV1(scope: WorkspaceScope, sessionId: number, state: CharacterInteractionRuntimeState): Promise<number[]> {
  const trigger = state.chatNarrative?.triggers.slice(-1)[0]
  if (!trigger || trigger.status === 'cancelled') return []
  const rows = await readResumableInteractionRunsV1(scope, sessionId)
  const pending: number[] = []
  for (const row of rows) {
    if (['completed', 'failed', 'cancelled'].includes(row.status)) continue
    const contract = JSON.parse(row.contractJson)
    if (contract.scope?.runtime?.baseSequence < trigger.requestedSequence
      || !contract.executionBindings?.some((b: {skillId?: string}) => ['character.chat-narrative-action', 'character.chat-narrative-options', 'character.chat-situation-construction', 'character.chat-action-revision'].includes(b.skillId ?? ''))) continue
    pending.push(row.id!)
  }
  return pending
}

function actorFor(state: CharacterInteractionRuntimeState, kind: ChatPlayerTriggerV1, preferred?: string, audience?: string[]): string | null {
  const message = kind === 'player-response' ? state.messages.filter(m => m.role === 'player' && m.supersededBySequence == null).slice(-1)[0] : null
  const active = state.activeScene!.activeParticipantKeys.filter(key => (!message?.audienceKeys || message.audienceKeys.includes(key))
    && (!audience || audience.includes(key))
    && (kind === 'player-response' || chatCanFollowThreadV1(state, key, {kind, actionSequences: []}) || chatHasPendingPlayerFollowupV1(state, key) || chatHasUnfinishedGoalV1(state, key)))
  if (preferred) {
    if (!active.includes(preferred)) throw new SfProjectCopyError("/source_37074e973f6143abaaad3af8", '选定角色不在场、听不到此消息或当前目标已结束。')
    return preferred
  }
  if (active.length > 1) throw new SfProjectCopyError("/source_142dc10960e7907d2a44b78b", '请选择本轮行动的角色。多人自动调度尚未开启。')
  return active[0] ?? null
}

export async function prepareChatNarrativeTurnV1(input: NewTurnSelection) {
  const selectedAudience = input.audienceKeys == null ? input.audienceKeys : [...input.audienceKeys]
  await assertInstanceBinding(input.sessionId, input.scope)
  const version = await readProductRuntimeStateVersion(input.sessionId)
  const state = (await readProductRuntimeState(input.sessionId)).interaction
  if (version.sequence !== input.expectedSequence || !state?.activeScene || !state.chatNarrative ||
    input.candidateOnly && input.candidateOnly.stateHash !== version.stateHash) throw new SfProjectCopyError("/source_7904d6efe92561a7c3f8d76b", '当前情境已变化，请刷新后继续。')
  if (state.remainingDirectorBudget < 2) throw new SfProjectCopyError("/source_d69aa1571aab801d077269c0", '当前预算不足以生成并审查角色行动。')
  const source = input.kind === 'scene-start' ? state.activeScene.startedAtSequence
    : input.kind === 'player-response' ? input.replyToSequence : version.sequence
  if (source == null) throw new SfProjectCopyError("/source_e8494c5d5bd40b552741541e", '缺少玩家消息。')
  const previous = state.chatNarrative.triggers.find(t => t.kind === input.kind && t.sourceEventSequence === source)
  if (['scene-start', 'player-response'].includes(input.kind) && previous) {
    if (previous.status === 'complete' || previous.status === 'waiting-player') return
    throw new SfProjectCopyError("/source_11bee274fdf18530e5c4acd7", '这次开场或回应已发起。请恢复候选，或明确选择继续，不会重复发送同一请求。')
  }
  const pending = await readPendingChatNarrativeRunsV1(input.scope, input.sessionId, state)
  if (pending.length) throw ((sfErrorP0) => new SfProjectCopyError("/source_b1278c0c7bd5893e3557f005", `上次行动尚未结束（运行 #${sfErrorP0}），请先恢复候选或取消该运行。`, {p0: sfErrorP0}))(`${(pending.join('、#'))}`)
  // Autonomous continuation needs unfinished goals; fresh player input can still receive a reply.
  const conversation = resolveChatTurnAudienceV1(state, input.kind, source, selectedAudience)
  const audienceParticipantKeys = conversation?.audienceParticipantKeys
  const direction = input.schedulingMode && input.schedulingMode !== 'manual'
    ? createChatScheduledDirectionV1(state, {mode: input.schedulingMode, kind: input.kind, sourceSequence: source, actionLimit: input.actionLimit ?? 1, audienceParticipantKeys}) : undefined
  const actor = direction?.actorKey ?? actorFor(state, input.kind, input.participantKey, audienceParticipantKeys)
  if (!actor) throw new SfProjectCopyError("/source_9c5bf5f37abf17f302b224c3", '角色当前目标已经结束，可以结束场景或稍后设置新情境。')
  let requestedDirection = input.settleSituation && !input.compare && state.chatNarrative.permissions.allowActorSituationExpansion
    ? {...(direction ?? {actorKey: actor, actionLimit: input.actionLimit ?? state.chatNarrative.permissions.maxActionsPerTrigger}), settleSituationVersion: 1 as const}
    : direction ?? (input.actionLimit === undefined ? undefined : {actorKey: actor, actionLimit: input.actionLimit})
  if (conversation) requestedDirection = {...(requestedDirection ?? {actorKey: actor, actionLimit: input.actionLimit ?? state.chatNarrative.permissions.maxActionsPerTrigger}), ...conversation}
  const trigger = {sequence: version.sequence + 1, kind: input.kind, sourceEventSequence: source,
    seed: null, ...(requestedDirection ? {direction: requestedDirection} : {})}
  const allowance = chatNewTurnAllowanceV1(state, trigger, actor, input.candidateOnly ? true : input.compare)
  if (state.remainingDirectorBudget < allowance) throw new SfProjectCopyError("/source_c9d9f5253b8e463849fc06a3", '当前预算不足以完成本次角色行动及所需的局面发展。')
  if (input.candidateOnly) assertChatCompareReadyV1(requestChatNarrativeTriggerV1(state, trigger), actor)
  return { actor, version, source, requestedDirection }
}

function assertChatCompareReadyV1(state: CharacterInteractionRuntimeState, actor: string) {
  const trigger = state.chatNarrative!.triggers.slice(-1)[0]!
  if (chatHasPendingTurnSettlementV1(state) || chatSituationConstructionRequestV1(state, actor)) throw new SfProjectCopyError('/source_33528990a3ad979ec26c8432', '请先处理本轮待完成的情境。')
  if (state.chatNarrative?.pendingEdit || trigger.status !== 'ready' || !chatCanActInTurnV1(state, actor, trigger)) {
    throw new SfProjectCopyError('/source_90b4833f590cb2a1409d723b', '当前没有可以比较的下一步行动。')
  }
}

/** Normal player path: explicit trigger → registered Harness candidate → atomic
 * action/consequences. It never runs on mount and never inserts a player message. */
export async function advanceChatNarrativeTurnV1(input: NewTurnSelection & {
  aiConfig: AIConfig; signal?: AbortSignal; onRunCreated?: OnRunCreated
  candidateOnly?: NonNullable<NewTurnSelection['candidateOnly']> & ChatTurnCandidateHost & {
    commandId: string; assertCommitAuthority: (session: ProductRuntimeSession) => Promise<void>
  }
}): Promise<void> {
  const instructionLocale = getLang()
  if (input.signal?.aborted) throw new SfProjectCopyError('/source_e646466e8ed3375a529e32f2', '角色行动已取消。')
  const plan = await prepareChatNarrativeTurnV1(input)
  if (!plan) return
  const { actor, version, source, requestedDirection } = plan
  const requested = await requestChatNarrativeTrigger({sessionId: input.sessionId,
    commandId: input.candidateOnly?.commandId ?? `chat.turn:${crypto.randomUUID()}`, baseSequence: version.sequence, baseStateHash: version.stateHash,
    kind: input.kind, sourceEventSequence: source, ...(requestedDirection ? {direction: requestedDirection} : {})}, input.candidateOnly?.assertCommitAuthority)
  await performPreparedTurn({...input, instructionLocale, actor, triggerSequence: requested.sequence, objective: turnObjective(input.kind, instructionLocale),
    ...(input.candidateOnly && { compare: true, expectedSaveHead: {
      sequence: requested.sequence, stateHash: (await readProductRuntimeStateVersion(input.sessionId)).stateHash,
    } })})
}

async function performPreparedTurn(input: {
  instructionLocale: LangCode
  scope: WorkspaceScope; sessionId: number; actor: string; triggerSequence: number; objective: string; aiConfig: AIConfig
  signal?: AbortSignal; onRunCreated?: OnRunCreated
  compare?: boolean
  candidateOnly?: ChatTurnCandidateHost & { stateHash: string }
  expectedSaveHead?: { sequence: number; stateHash: string }
}): Promise<void> {
  const {instructionLocale} = input
  const initial = (await readProductRuntimeState(input.sessionId)).interaction!
  const originalTrigger = initial.chatNarrative!.triggers.slice(-1)[0]!
  const remaining = chatTurnActionLimitV1(initial.chatNarrative!.permissions, originalTrigger) - originalTrigger.actionSequences.length
  for (let i = 0; i < remaining; i++) {
    if (input.signal?.aborted) return
    let current = (await readProductRuntimeState(input.sessionId)).interaction!
    const trigger = current.chatNarrative!.triggers.slice(-1)[0]!
    if (trigger.requestedSequence !== input.triggerSequence || trigger.status !== 'ready' || current.remainingDirectorBudget < 2) return
    let actor = trigger.direction?.scheduling ? nextChatScheduledActorV1(current, trigger) : input.actor
    if (!actor || !chatCanActInTurnV1(current, actor, trigger)) return
    if (input.candidateOnly) assertChatCompareReadyV1(current, actor)
    const story = current.chatNarrative!
    if (story.pendingSituation && (trigger.direction?.scheduling || story.pendingSituation.actorKey === actor)
      && chatSituationConstructionBlockedV1(current)) return
    const request = chatSituationConstructionRequestV1(current, actor)
    if (request?.actorKey === actor) {
      if (current.remainingDirectorBudget < chatSituationAndActionAllowanceV1(input.compare)) throw new SfProjectCopyError("/source_2dec00dfd6e12e7d82b97b70", '当前预算不足以发展角色方向并继续演绎。')
      const situation = await generateInteractionRuntimeCandidateV1({instructionLocale, scope: input.scope, productRuntimeSessionId: input.sessionId,
        skillId: 'character.chat-situation-construction', participantKey: 'player', narrativeTriggerSequence: input.triggerSequence,
        objective: getProjectCopy(instructionLocale).text('/source_c0a687fbe8577a8b99b45d28'),
        aiConfig: input.aiConfig, signal: input.signal, onRunCreated: input.onRunCreated})
      if (input.signal?.aborted) return
      await adoptInteractionRuntimeCandidateV1({scope: input.scope, runId: situation.snapshot.run.id})
      current = (await readProductRuntimeState(input.sessionId)).interaction!
      if (input.signal?.aborted || current.chatNarrative!.triggers.slice(-1)[0]?.requestedSequence !== input.triggerSequence
        || current.chatNarrative!.triggers.slice(-1)[0]?.status !== 'ready') return
      if (trigger.direction?.scheduling) actor = nextChatScheduledActorV1(current, current.chatNarrative!.triggers.slice(-1)[0]!)
      if (!actor) return
    }
    if (current.remainingDirectorBudget < chatPreparedTurnAllowanceV1(current, actor, input.compare)) return
    const generated = await generateInteractionRuntimeCandidateV1({instructionLocale, scope: input.scope, productRuntimeSessionId: input.sessionId,
      skillId: input.compare ? 'character.chat-narrative-options' : 'character.chat-narrative-action', participantKey: actor, narrativeTriggerSequence: input.triggerSequence,
      objective: input.objective, aiConfig: input.aiConfig, signal: input.signal, onRunCreated: input.onRunCreated,
      ...(input.candidateOnly && { assertModelDispatchAuthority: input.candidateOnly.assertModelDispatchAuthority, expectedSaveHead: input.expectedSaveHead })})
    if (input.signal?.aborted) return
    // Comparison ends at the reviewed checkpoint. Even a multi-action trigger
    // cannot select an alternative or execute a sequel without player input.
    if (input.compare) return
    await adoptInteractionRuntimeCandidateV1({scope: input.scope, runId: generated.snapshot.run.id})
  }
  if (input.signal?.aborted || input.compare) return
  const current = (await readProductRuntimeState(input.sessionId)).interaction!
  if (current.chatNarrative!.triggers.slice(-1)[0]?.requestedSequence !== input.triggerSequence
    || !chatHasPendingTurnSettlementV1(current)) return
  if (current.remainingDirectorBudget < 2) throw new SfProjectCopyError("/source_73cd1f96fa7258efdbaa959f", '角色这一步已保存；本轮情境尚未补齐，剩余预算不足。')
  const settlement = await generateInteractionRuntimeCandidateV1({instructionLocale, scope: input.scope, productRuntimeSessionId: input.sessionId,
    skillId: 'character.chat-situation-construction', participantKey: 'player', narrativeTriggerSequence: input.triggerSequence,
    objective: getProjectCopy(instructionLocale).text('/source_7173a63c114603d659e93059'),
    aiConfig: input.aiConfig, signal: input.signal, onRunCreated: input.onRunCreated})
  if (input.signal?.aborted) return
  await adoptInteractionRuntimeCandidateV1({scope: input.scope, runId: settlement.snapshot.run.id})
}

/** An explicit backstage request is neither player dialogue nor an event that
 * has happened. Construct and review first, then let one selected role act. */
export async function createChatNarrativeSituationV1(input: {
  scope: WorkspaceScope; sessionId: number; expectedSequence: number; seed: string; participantKey?: string; actionLimit?: number; schedulingMode?: ChatSchedulingModeV1; settleSituation?: true; audienceKeys?: string[] | null
  aiConfig: AIConfig; actionAiConfig?: AIConfig; signal?: AbortSignal; onRunCreated?: (id: number) => void
}): Promise<void> {
  const instructionLocale = getLang()
  const selectedAudience = input.audienceKeys == null ? input.audienceKeys : [...input.audienceKeys]
  await assertInstanceBinding(input.sessionId, input.scope)
  if (input.signal?.aborted) throw new SfProjectCopyError("/source_931b43e87271823c286b69ea", '情境构建已取消。')
  const version = await readProductRuntimeStateVersion(input.sessionId)
  const state = (await readProductRuntimeState(input.sessionId)).interaction
  if (version.sequence !== input.expectedSequence || !state?.activeScene || !state.chatNarrative) throw new SfProjectCopyError("/source_7904d6efe92561a7c3f8d76b", '当前情境已变化，请刷新后继续。')
  const conversation = resolveChatTurnAudienceV1(state, 'player-seed', version.sequence, selectedAudience)
  const audienceParticipantKeys = conversation?.audienceParticipantKeys
  const active = state.activeScene.activeParticipantKeys.filter(key => !audienceParticipantKeys || audienceParticipantKeys.includes(key))
  const direction = input.schedulingMode && input.schedulingMode !== 'manual'
    ? createChatScheduledDirectionV1(state, {mode: input.schedulingMode, kind: 'player-seed', sourceSequence: version.sequence, actionLimit: input.actionLimit ?? 1, audienceParticipantKeys}) : undefined
  const actor = direction?.actorKey ?? (input.participantKey || (active.length === 1 ? active[0] : null))
  if (!actor || !active.includes(actor)) throw new SfProjectCopyError("/source_a2d7341df3de18ed87213537", '请选择新情境中行动的在场角色。')
  if (state.remainingDirectorBudget < chatSituationAndActionAllowanceV1()) throw new SfProjectCopyError("/source_b261456f3b625c5e6c081a1e", '当前预算不足以构建、审查并演绎新情境。')
  if ((await readPendingChatNarrativeRunsV1(input.scope, input.sessionId, state)).length) throw new SfProjectCopyError("/source_0f48b1019b01eb5c9aea476a", '请先恢复或取消尚未完成的行动。')
  let requestedDirection = input.settleSituation && state.chatNarrative.permissions.allowActorSituationExpansion
    ? {...(direction ?? {actorKey: actor, actionLimit: input.actionLimit ?? state.chatNarrative.permissions.maxActionsPerTrigger}), settleSituationVersion: 1 as const}
    : direction ?? (input.actionLimit === undefined ? undefined : {actorKey: actor, actionLimit: input.actionLimit})
  if (conversation) requestedDirection = {...(requestedDirection ?? {actorKey: actor, actionLimit: input.actionLimit ?? state.chatNarrative.permissions.maxActionsPerTrigger}), ...conversation}
  const trigger = await requestChatNarrativeTrigger({sessionId: input.sessionId, commandId: `chat.seed:${crypto.randomUUID()}`,
    baseSequence: version.sequence, baseStateHash: version.stateHash, kind: 'player-seed', sourceEventSequence: version.sequence, seed: input.seed, ...(requestedDirection ? {direction: requestedDirection} : {})})
  const generated = await generateInteractionRuntimeCandidateV1({instructionLocale, scope: input.scope, productRuntimeSessionId: input.sessionId,
    skillId: 'character.chat-situation-construction', participantKey: 'player', narrativeTriggerSequence: trigger.sequence,
    objective: getProjectCopy(instructionLocale).text('/source_39775260c58fa245fb8dde90'),
    aiConfig: input.aiConfig, signal: input.signal, onRunCreated: input.onRunCreated})
  if (input.signal?.aborted) return
  await adoptInteractionRuntimeCandidateV1({scope: input.scope, runId: generated.snapshot.run.id})
  await performPreparedTurn({...input, instructionLocale, aiConfig: input.actionAiConfig ?? input.aiConfig, actor, triggerSequence: trigger.sequence,
    objective: getProjectCopy(instructionLocale).text('/source_e75fbfc29d5bddacd73d8b73')})
}
