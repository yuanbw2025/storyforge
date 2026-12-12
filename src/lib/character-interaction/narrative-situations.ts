import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {parseChatFactDiscoveriesV1, applyChatFactDiscoveriesV1} from './narrative-discovery'
import {parseChatInquiryResultV1, parseChatInquiryReviewV1, chatInquiryReviewPassedV1, applyChatInquiryResultV1} from './narrative-inquiry'
import {parseChatInquiryEvidenceVersionV1} from './inquiry-evidence'
import {isChatMessageRetrievableV1} from './narrative-retrieval'
import {recordChatFactEvidenceV1, parseChatFactEvidenceVersionV1} from './fact-evidence'
import {canonicalStringify} from '../agent/run/hash'
import type {CharacterInteractionRuntimeState} from '../types'
import {CHAT_SITUATION_REVIEW_CHECKS_V1} from '../types/chat-narrative'
import type {ChatSituationDraftV1, ChatSituationReviewV1} from '../types/chat-narrative'
import {chatTurnActionLimitV1, parseChatNarrativeStateV1} from './narrative-contract'
import {chatSituationConstructionBlockedV1, chatSituationConstructionRequestV1} from './narrative-progression'
import {chatRelationshipEvidenceV1} from './narrative-relationships'
import {assertChatTurnAudienceV1, chatTurnAudienceBoundaryV1, chatTurnAudienceGuidanceV1, chatTurnHasPrivateSceneBoundaryV1} from './narrative-audience'

function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_71f6e46354670bca93b61f96", `[chat-situation] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
function object(value: unknown, fields: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join(',') !== fields.split(',').sort().join(',')) fail(new SfProjectCopyText("/source_78533bf6243d74d7b6fb00e8",'情境字段不在允许闭集'))
  return value as Record<string, unknown>
}
function text(value: unknown, max = 2000): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail(new SfProjectCopyText("/source_a5e4a2969f38de2733fea951",'情境文本无效或超出预算'))
}
function key(value: unknown): asserts value is string {
  text(value, 160)
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(value)) fail(new SfProjectCopyText("/source_dd7308f54d8d7244e08756e6",'情境标识无效'))
}
function list(value: unknown, max: number): unknown[] {
  if (!Array.isArray(value) || value.length > max) fail(new SfProjectCopyText("/source_eb5daddfcc57037e0dcb19e4",'情境数组超出上限'))
  return value
}
function keys(value: unknown, max = 200): string[] {
  const array = list(value, max); array.forEach(key)
  if (new Set(array).size !== array.length) fail(new SfProjectCopyText("/source_7d2fe32b034ac4d383d34813",'情境引用重复'))
  return array as string[]
}

export function parseChatSituationDraftV1(value: unknown): ChatSituationDraftV1 {
  const hasDiscoveries = value != null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'discoveries')
  const hasInquiry = value != null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'inquiryResult')
  const draft = object(value, 'kind,title,location,timeLabel,newFacts,newGoals,newThreads,possibilities' + (hasDiscoveries ? ',discoveries' : '') + (hasInquiry ? ',inquiryResult' : ''))
  if (hasDiscoveries) parseChatFactDiscoveriesV1(draft.discoveries)
  if (hasInquiry) parseChatInquiryResultV1(draft.inquiryResult)
  if (draft.kind !== 'chat-situation') fail(new SfProjectCopyText("/source_93238a6c23b4f6efa204c610",'情境候选类型无效'))
  text(draft.title, 1000); text(draft.location, 1000); text(draft.timeLabel, 1000)
  for (const value of list(draft.newFacts, 5)) {
    const fact = object(value, 'factKey,kind,text,audienceKeys,evidenceFactKeys,seedExcerpt')
    key(fact.factKey); text(fact.text); text(fact.seedExcerpt)
    if (!['observation', 'object', 'place', 'temporary-character'].includes(String(fact.kind))) fail(new SfProjectCopyText("/source_70cf98b3b907686ad61f78a1",'情境事实类型无效'))
    keys(fact.audienceKeys, 33); keys(fact.evidenceFactKeys)
  }
  for (const value of list(draft.newGoals, 8)) {
    const goal = object(value, 'goalKey,actorKey,desire,concern,boundary,evidenceFactKeys')
    key(goal.goalKey); key(goal.actorKey); text(goal.desire); text(goal.concern); text(goal.boundary); keys(goal.evidenceFactKeys)
  }
  for (const value of list(draft.newThreads, 3)) {
    const thread = object(value, 'threadKey,title,question,audienceKeys,participantKeys,evidenceFactKeys,closureSignals')
    key(thread.threadKey); text(thread.title, 1000); text(thread.question)
    keys(thread.audienceKeys, 33); keys(thread.participantKeys, 32); keys(thread.evidenceFactKeys)
    const signals = list(thread.closureSignals, 8)
    if (!signals.length) fail(new SfProjectCopyText("/source_38b1af362a8d2d1b53f09f9c",'新剧情线没有收束信号'))
    signals.forEach(signal => text(signal, 1000))
  }
  for (const value of list(draft.possibilities, 32)) {
    const possibility = object(value, 'actorKey,text,evidenceFactKeys')
    key(possibility.actorKey); text(possibility.text); keys(possibility.evidenceFactKeys)
  }
  return structuredClone(value) as ChatSituationDraftV1
}

/** Review findings are evidence, not a claim of infallible semantic validation.
 * All five questions must be answered for this exact proposal before adoption. */
export function parseChatSituationReviewV1(value: unknown, draft: ChatSituationDraftV1): ChatSituationReviewV1 {
  const review = object(value, 'reviewedProposalJson,checks' + (draft.inquiryResult ? ',inquiryReview' : ''))
  if (draft.inquiryResult) parseChatInquiryReviewV1(review.inquiryReview, draft.inquiryResult)
  if (review.reviewedProposalJson !== canonicalStringify(draft)) fail(new SfProjectCopyText("/source_5b5ff460cc350be7d44783d1",'情境审查绑定了另一份候选'))
  const checks = list(review.checks, CHAT_SITUATION_REVIEW_CHECKS_V1.length)
  if (checks.length !== CHAT_SITUATION_REVIEW_CHECKS_V1.length) fail(new SfProjectCopyText("/source_e995192f2e6c0a6108129fe1",'情境语义审查不完整'))
  const seen = new Set<string>()
  for (const item of checks) {
    const check = object(item, 'check,passed,reason')
    if (!CHAT_SITUATION_REVIEW_CHECKS_V1.includes(check.check as typeof CHAT_SITUATION_REVIEW_CHECKS_V1[number]) || seen.has(String(check.check))) fail(new SfProjectCopyText("/source_5fbbb8f97b88b1f63748d280",'情境审查项目无效或重复'))
    if (typeof check.passed !== 'boolean') fail(new SfProjectCopyText("/source_e1818d3b7490dd21441c6a6a",'情境审查结果无效'))
    text(check.reason); seen.add(String(check.check))
  }
  return structuredClone(value) as ChatSituationReviewV1
}

export function isChatSituationPreparedV1(state: CharacterInteractionRuntimeState, actorKey?: string): boolean {
  const story = state.chatNarrative, trigger = story?.triggers.slice(-1)[0]
  if (!story || !trigger) return false
  if (trigger.kind === 'player-seed') return ['player-request', 'continued-thread'].includes(story.situation.seed.origin)
    && story.situation.seed.sourceEventSequence === trigger.requestedSequence && chatSituationConstructionRequestV1(state, actorKey) === null
  return chatSituationConstructionRequestV1(state, actorKey) === null
}

/** Preserve every established fact, goal and unresolved thread. The constructor
 * may add authorized local background; it cannot execute the player's choices. */
export function applyChatSituationV1(stateValue: CharacterInteractionRuntimeState, input: {
  sequence: number; triggerSequence: unknown; draft: unknown; review: unknown; factEvidenceVersion?: unknown; inquiryEvidenceVersion?: unknown
}): CharacterInteractionRuntimeState {
  const draft = parseChatSituationDraftV1(input.draft), review = parseChatSituationReviewV1(input.review, draft)
  if (review.checks.some(check => !check.passed) || review.inquiryReview && !chatInquiryReviewPassedV1(review.inquiryReview)) fail(new SfProjectCopyText("/source_98954fcb6b969d0e2a4c0d58",'情境语义审查未通过，原有局面保留'))
  return previewChatSituationV1(stateValue, {...input, draft})
}

/** Deterministic dry-run only. Callers cannot persist this projection in place
 * of the reviewed situation command. */
export function previewChatSituationV1(stateValue: CharacterInteractionRuntimeState, input: {
  sequence: number; triggerSequence: unknown; draft: unknown; factEvidenceVersion?: unknown; inquiryEvidenceVersion?: unknown
}): CharacterInteractionRuntimeState {
  const state = structuredClone(stateValue), story = state.chatNarrative, scene = state.activeScene
  parseChatFactEvidenceVersionV1(input.factEvidenceVersion)
  parseChatInquiryEvidenceVersionV1(input.inquiryEvidenceVersion)
  if (!story || !scene || story.situation.sceneKey !== scene.sceneKey) fail(new SfProjectCopyText("/source_34984488ffb22cb8205c905b",'缺少已衔接的当前情境'))
  const trigger = story.triggers[story.triggers.length - 1]
  if (chatSituationConstructionBlockedV1(state)) fail(new SfProjectCopyText("/source_e5f31e9577158c53c0e53151",'该请求已经构建情境'))
  const request = chatSituationConstructionRequestV1(state)
  if (!trigger || trigger.status !== 'ready' || trigger.requestedSequence !== input.triggerSequence || !request) fail(new SfProjectCopyText("/source_f177094a8ac3675f74ac9d0b",'情境构建必须来自尚未执行的明确玩家请求或已审查角色方向'))
  if (!Number.isSafeInteger(input.sequence) || input.sequence <= 0 || input.sequence <= story.lastEventSequence) fail(new SfProjectCopyText("/source_9143baed2ebb65b46adc9aad",'情境提交事件无效'))
  if (state.remainingDirectorBudget < 2) fail(new SfProjectCopyText("/source_3702c7174475ef0682c20df0",'情境构建与审查预算不足'))
  const draft = parseChatSituationDraftV1(input.draft)
  const boundary = chatTurnAudienceBoundaryV1(state, trigger)
  const conversation = boundary?.audienceParticipantKeys
  if (conversation) {
    assertChatTurnAudienceV1(boundary, state.playerKey, [
      ...draft.newFacts.flatMap(f => f.audienceKeys), ...draft.newGoals.map(g => g.actorKey),
      ...draft.newThreads.flatMap(t => [...t.audienceKeys, ...t.participantKeys]), ...draft.possibilities.map(p => p.actorKey),
      ...(draft.discoveries ?? []).map(d => d.actorKey), ...(draft.inquiryResult?.audienceKeys ?? []),
    ])
    if (chatTurnHasPrivateSceneBoundaryV1(state, boundary) && (draft.title !== story.situation.title
      || draft.location !== story.situation.location || draft.timeLabel !== story.situation.timeLabel)) fail(new SfProjectCopyText("/source_70b7282484669da2f119b07a",'私聊不能改变所有在场人物共用的场景名称、地点或时间'))
  }
  if (request.origin === 'player-followup' && (!draft.newGoals.some(g => g.actorKey === request.actorKey)
    || !draft.newThreads.some(t => t.participantKeys.includes(request.actorKey)))) fail(new SfProjectCopyText("/source_c2d2384d87675a62887fe656",'新事项须给出有依据的自身新目标和可收束问题，不能只生成背景后继续空转'))
  if (request.origin === 'player-followup' && (draft.newFacts.some(f => f.audienceKeys.some(k => !request.audienceKeys.includes(k)))
    || draft.newThreads.some(t => t.audienceKeys.some(k => !request.audienceKeys.includes(k)) || t.participantKeys.some(k => k !== request.actorKey)))) fail(new SfProjectCopyText("/source_01300ad35c0f0ca846212753",'新事项不能向原对话之外传播请求或替其他角色承接'))
  const observationResult = request.origin === 'continued-thread' && story.pendingSituation?.purpose === 'observation-result'
  if (story.pendingSituation?.purpose === 'inquiry-result' && !draft.inquiryResult) fail(new SfProjectCopyText("/source_5c1cd3f049755b36ca680ffe",'待询问结算只能提供同一实际问题的有限答复'))
  if (observationResult && (draft.title !== story.situation.title || draft.newGoals.length || draft.newThreads.length || draft.possibilities.length
    || draft.newFacts.some(f => f.kind !== 'observation'))) fail(new SfProjectCopyText("/source_6b4d5c02e4b6c88f3a313086",'已完成观察的结果只能补充有限观察或授权发现，不能建立新目标、剧情线、计划或物件'))
  if (draft.newFacts.length > story.permissions.maxNewFactsPerAction) fail(new SfProjectCopyText("/source_66ca37bd1abef991e6e5ca48",'新增情境事实超出授权数量'))
  if (!draft.newFacts.length && !draft.newGoals.length && !draft.newThreads.length && !draft.possibilities.length && !draft.discoveries?.length && !draft.inquiryResult) fail(new SfProjectCopyText("/source_a4d2441665cef79a2d337a84",'情境候选没有可执行的新方向'))
  if (draft.inquiryResult) {
    if (request.origin !== 'continued-thread' || draft.title !== story.situation.title || draft.location !== story.situation.location || draft.timeLabel !== story.situation.timeLabel
      || draft.newFacts.length || draft.newGoals.length || draft.newThreads.length || draft.possibilities.length || draft.discoveries?.length) fail(new SfProjectCopyText("/source_3f81127906d6f37330aca66f",'实际答复只能记录本次说法及授权事实，不能同时预执行新的剧情或改变时地'))
    applyChatInquiryResultV1(state, draft.inquiryResult, input.sequence, input.factEvidenceVersion, input.inquiryEvidenceVersion)
  }
  // Discoveries preserve canonical fact identity. New conditions cannot be
  // invented here; author-selected rules and the exact investigation are checked.
  if (draft.discoveries?.length && (request.actorKey == null || draft.location !== story.situation.location || draft.timeLabel !== story.situation.timeLabel)) fail(new SfProjectCopyText("/source_70dee1be5e219f1c734c127b",'发现必须绑定角色实际调查且保持原时地'))
  applyChatFactDiscoveriesV1(state, draft.discoveries ?? [], input.sequence)
  const viewers = [state.playerKey, ...scene.activeParticipantKeys]
  const initialFacts = new Map(story.situation.facts.map(fact => [fact.factKey, fact]))
  for (const item of draft.newFacts) {
    if (observationResult && !story.situation.facts.some(f => f.origin === 'runtime-consequence' && f.sourceEventSequence === story.pendingSituation!.sourceEventSequence
      && item.evidenceFactKeys.includes(f.factKey) && story.pendingSituation!.evidenceFactKeys.includes(f.factKey))) fail(new SfProjectCopyText("/source_ca2b08e7b53f40fa1e959a0a",'观察结果必须引用原已完成观察的事实'))
    if (!story.permissions.allowedNewFactKinds.includes(item.kind)) fail(new SfProjectCopyText("/source_269db66fb17609d890e33fce",'新增情境事实类型未经作品授权'))
    if (story.situation.facts.some(f => f.factKey === item.factKey || f.text === item.text)) fail(new SfProjectCopyText("/source_8ab04821fd42e990ee63b78f",'不得重写或重复创建既有事实'))
    if (item.audienceKeys.some(viewer => !viewers.includes(viewer))) fail(new SfProjectCopyText("/source_fdc81635d792415bbff47304",'新增事实引用场外人物'))
    if (!request.text.includes(item.seedExcerpt)) fail(new SfProjectCopyText("/source_7a499d3e0bc24dd2b04bd2e3",'新增情境事实缺少真实请求依据'))
    if (request.actorKey && (!item.audienceKeys.includes(request.actorKey) || !item.evidenceFactKeys.length)) fail(new SfProjectCopyText("/source_13fdc87deb4e6fc3a5827216",'角色推进只能补充有可知依据的自身局面'))
    for (const factKey of item.evidenceFactKeys) {
      const fact = initialFacts.get(factKey)
      if (!fact || item.audienceKeys.some(viewer => !fact.audienceKeys.includes(viewer))) fail(new SfProjectCopyText("/source_316021681bd08024cb72510f",'新增事实不能传播不可知的依据'))
    }
    story.situation.facts.push({factKey: item.factKey, text: item.text, audienceKeys: item.audienceKeys,
      origin: 'runtime-situation', sourceKnowledgeKey: null, sourceEventSequence: input.sequence})
  }
  recordChatFactEvidenceV1(story, input.factEvidenceVersion, draft.newFacts.map(item => ({factKey: item.factKey,
    kind: item.kind, evidenceFactKeys: item.evidenceFactKeys, actorKey: request.actorKey ?? null,
    goalKey: story.pendingSituation?.goalKey ?? null, source: 'situation'})))
  if (request.actorKey && (draft.location !== story.situation.location || draft.timeLabel !== story.situation.timeLabel)) fail(new SfProjectCopyText("/source_482c9b2e580cea286f13bd04",'角色推进不能擅自改变玩家所处时间地点'))
  if (draft.location !== story.situation.location && (!story.permissions.allowedNewFactKinds.includes('place')
    || !request.text.includes(draft.location) || !draft.newFacts.some(f => f.kind === 'place' && f.text.includes(draft.location) && viewers.every(v => f.audienceKeys.includes(v))))) fail(new SfProjectCopyText("/source_1fa13568533e94afbafb3641",'地点变化缺少明确请求及授权的公开地点事实'))
  if (draft.timeLabel !== story.situation.timeLabel && (!request.text.includes(draft.timeLabel)
    || !draft.newFacts.some(f => f.kind === 'observation' && f.text.includes(draft.timeLabel) && viewers.every(v => f.audienceKeys.includes(v))))) fail(new SfProjectCopyText("/source_b3cc9c10af7edbfd67609cab",'时间变化缺少明确请求及公开观察'))
  for (const goal of draft.newGoals) {
    if (request.actorKey && (goal.actorKey !== request.actorKey || !goal.evidenceFactKeys.length)) fail(new SfProjectCopyText("/source_e819ee79e369c5120b436987",'角色推进不能替其他角色设定目标'))
    if (!scene.activeParticipantKeys.includes(goal.actorKey)) fail(new SfProjectCopyText("/source_5549ef5d7e8404e576440916",'不能替玩家或场外角色设定目标'))
    if (story.situation.goals.some(g => g.goalKey === goal.goalKey || g.actorKey === goal.actorKey && g.desire === goal.desire)) fail(new SfProjectCopyText("/source_54faeb6deb44a6ee4ece0e30",'不得重复或覆写旧目标'))
    story.situation.goals.push({...goal, status: 'active', updatedSequence: input.sequence})
  }
  for (const thread of draft.newThreads) {
    if (request.actorKey && (!thread.participantKeys.includes(request.actorKey) || !thread.audienceKeys.includes(request.actorKey) || !thread.evidenceFactKeys.length)) fail(new SfProjectCopyText("/source_ef62ad9cf9cb4bcda305e10c",'角色推进的新问题须关联自身可知事项'))
    if (story.situation.threads.some(t => t.threadKey === thread.threadKey || t.question === thread.question)) fail(new SfProjectCopyText("/source_bc4f1bbaa8521ade1454879c",'不得重复或覆写旧剧情线'))
    if (thread.participantKeys.some(actor => !scene.activeParticipantKeys.includes(actor)) || thread.audienceKeys.some(viewer => !viewers.includes(viewer))) fail(new SfProjectCopyText("/source_f2d8ede4aa2132dcb8bfe783",'新剧情线引用了场外人物'))
    story.situation.threads.push({...thread, status: 'open', updatedSequence: input.sequence})
  }
  if (draft.possibilities.some(p => !scene.activeParticipantKeys.includes(p.actorKey))) fail(new SfProjectCopyText("/source_52c11a1bf112bcff655613f9",'不能替玩家或场外角色预定行动'))
  if (request.actorKey && draft.possibilities.some(p => p.actorKey !== request.actorKey || !p.evidenceFactKeys.length)) fail(new SfProjectCopyText("/source_c0ce7811be8dce2d22b3857a",'角色推进不能替其他角色规划行动'))
  if (!observationResult && !draft.inquiryResult) story.situation.possibilities = request.actorKey
    ? [...story.situation.possibilities.filter(p => p.actorKey !== request.actorKey), ...draft.possibilities]
    : conversation ? [...story.situation.possibilities.filter(p => !conversation.includes(p.actorKey)), ...draft.possibilities] : draft.possibilities
  story.situation.title = draft.title
  story.situation.location = draft.location; story.situation.timeLabel = draft.timeLabel
  story.situation.seed = {text: request.text, origin: request.origin, sourceEventSequence: trigger.requestedSequence, sourceThreadKey: request.sourceThreadKey}
  delete story.pendingSituation
  if (trigger.direction?.settleSituationVersion === 1 && trigger.actionSequences.length >= chatTurnActionLimitV1(story.permissions, trigger)) trigger.status = 'complete'
  story.revision++; story.lastEventSequence = input.sequence
  state.chatNarrative = parseChatNarrativeStateV1(story, {participantKeys: state.profiles.map(p => p.participantKey), characterKeys: state.profiles.map(p => p.characterKey), sceneKeys: state.sceneTemplates.map(s => s.sceneKey)})
  scene.title = draft.title; scene.location = draft.location; scene.timeLabel = draft.timeLabel
  state.remainingDirectorBudget -= 2
  return state
}

/** Coordinator-only material from this immutable product instance. Never use
 * this source for a role's expression; the role reader remains independently filtered. */
export function chatSituationCoordinatorViewV1(state: CharacterInteractionRuntimeState, locale?: LangCode) {
  if (!state.chatNarrative || !state.activeScene) fail(new SfProjectCopyText("/source_cfd55126477062d3b53b10ff",'当前实例没有叙事情境'))
  return structuredClone({
    profiles: state.profiles, knowledge: state.knowledge, persona: state.chatNarrative.persona,
    ...chatTurnAudienceGuidanceV1(state.chatNarrative.triggers[state.chatNarrative.triggers.length - 1]?.direction, locale),
    ...(state.chatNarrative.discoveryHistory ? {discoveryHistory: state.chatNarrative.discoveryHistory} : {}),
    ...(state.chatNarrative.inquiryHistory ? {inquiryHistory: state.chatNarrative.inquiryHistory} : {}),
    relationships: state.relationships,
    relationshipEvidence: state.profiles.flatMap(p => chatRelationshipEvidenceV1(state, p.participantKey)),
    permissions: state.chatNarrative.permissions, situation: state.chatNarrative.situation,
    activeParticipantKeys: state.activeScene.activeParticipantKeys, remainingBudget: state.remainingDirectorBudget,
    trigger: state.chatNarrative.triggers[state.chatNarrative.triggers.length - 1] ?? null,
    ...(state.chatNarrative.pendingSituation ? {pendingSituation: state.chatNarrative.pendingSituation, constructionRequest: chatSituationConstructionRequestV1(state)} : {}),
    ...(state.chatNarrative.pendingEdit ? {pendingEdit: state.chatNarrative.pendingEdit} : {}),
    messages: state.messages.filter(m => m.eventSequence > state.activeScene!.startedAtSequence && m.supersededBySequence == null && isChatMessageRetrievableV1(state, m)),
  })
}
