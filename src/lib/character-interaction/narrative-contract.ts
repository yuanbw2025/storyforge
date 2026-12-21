import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {assertChatInquiryRespondentReferenceV1} from './inquiry-settlement'
import {chatTurnAudienceGuidanceV1} from './narrative-audience'
import {parseChatControlHandoffRecordV1} from './control-handoff-state'
import {CHAT_HISTORY_CAPACITY_V1, assertChatHistoryCapacityV1} from './history-capacity'
import {validateChatSceneTransitionRecordsV1} from './narrative-scene-transition'
import {validateChatResolutionEvidenceV1} from './resolution-evidence'
import {validateChatFactEvidenceV1} from './fact-evidence'
import {validateChatInquiryHistoryV1, chatInquiryRepliesV1} from './narrative-inquiry'
import {chatPlayerPauseSequencesV1, rebaseChatPlayerPausesV1, validateChatGoalPlayerPauseV1} from './narrative-player-pause'
import {validateChatMemoryReconciliationRecordsV1} from './memory-reconciliation'
import {validateChatFactDiscoveryRuleV1, validateChatDiscoveryHistoryV1, chatActorInvestigationResultsV1} from './narrative-discovery'
import {validateChatMessageEditDraftV1} from './narrative-edit-contract'
import {chatCommitmentSequencesV1, rebaseChatCommitmentsV1, validateChatGoalCommitmentsV1} from './narrative-commitments'
import {parseChatPersonaV1} from './persona-source'
import { isSha256Hash } from '../product-production/hash'
import { CHAT_NARRATIVE_TRIGGERS_V1, CHAT_THREAD_STATUSES_V1 } from '../types/chat-narrative'
import type { ChatNarrativePermissionsV1, ChatNarrativeStateV1, ChatNarrativeTriggerStateV1, ChatTurnDirectionV1, ChatSituationV1, FrozenChatNarrativeV1 } from '../types/chat-narrative'
import type { FrozenChatSourceProjectionV1 } from '../types/character-interaction'

type Row = Record<string, unknown>
export const CHAT_INITIAL_FACT_CAPACITY_V1 = 200
export function chatTurnActionLimitV1(permissions: ChatNarrativePermissionsV1, trigger: ChatNarrativeTriggerStateV1): number {
  return trigger.direction?.actionLimit ?? permissions.maxActionsPerTrigger
}

export function parseChatTurnDirectionV1(value: unknown, participantKeys: readonly string[], maximum: number): ChatTurnDirectionV1 {
  const hasScheduling = value != null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'scheduling')
  const hasSettlement = value != null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'settleSituationVersion')
  const hasAudience = value != null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'audienceParticipantKeys')
  const hasMode = value != null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'conversationMode')
  const direction = row(value, 'actorKey,actionLimit' + (hasScheduling ? ',scheduling' : '') + (hasSettlement ? ',settleSituationVersion' : '') + (hasAudience ? ',audienceParticipantKeys' : '') + (hasMode ? ',conversationMode' : ''), new SfProjectCopyText("/source_fcc488a572701dda82cf9cf1",'本轮演绎设置'))
  if (hasMode && (!hasAudience || direction.conversationMode !== 'private' && direction.conversationMode !== 'present')) fail(new SfProjectCopyText("/source_c3ba11c7d6bf43ea1114292f",'本轮对话方式缺少听众或无效'))
  if (hasSettlement && direction.settleSituationVersion !== 1) fail(new SfProjectCopyText("/source_8297645d3e5d39785a4317f3",'本轮情境结算版本无效'))
  const settlement = hasSettlement ? {settleSituationVersion: 1 as const} : {}
  members([direction.actorKey], participantKeys, new SfProjectCopyText("/source_248d1533a7c334ed1e79cd9a",'本轮行动角色'), true)
  const audience = hasAudience ? members(direction.audienceParticipantKeys, participantKeys, new SfProjectCopyText("/source_be2ed7fd248281251379b261",'本轮对话角色'), true) : undefined
  if (audience && !audience.includes(String(direction.actorKey))) fail(new SfProjectCopyText("/source_ffb2be32e1365de22ef1cfea",'本轮行动角色不在对话范围'))
  const conversation = audience ? {audienceParticipantKeys: [...audience], ...(hasMode ? {conversationMode: direction.conversationMode as 'private' | 'present'} : {})} : {}
  integer(direction.actionLimit, new SfProjectCopyText("/source_eac3866baa451c862d72222b",'本轮动作上限'), 1, maximum)
  if (hasScheduling) {
    const scheduling = row(direction.scheduling, 'mode,participantKeys', new SfProjectCopyText("/source_bc9ad3d0bc85e4dc2c0d0f31",'本轮角色调度'))
    if (!['natural', 'round-robin'].includes(String(scheduling.mode))) fail(new SfProjectCopyText("/source_192d2bd533790775ce07b784",'本轮角色调度方式无效'))
    const pool = members(scheduling.participantKeys, participantKeys, new SfProjectCopyText("/source_e3a58eaa1cfc88adefd6879a",'本轮调度角色'), true)
    if (!pool.includes(String(direction.actorKey))) fail(new SfProjectCopyText("/source_e6bbf0258c56d9e44ef3d37f",'本轮首选角色不在调度范围'))
    if (audience && pool.some(key => !audience.includes(key))) fail(new SfProjectCopyText("/source_b9c7d83b0fad0684e5060cd0",'本轮调度角色超出对话范围'))
    return {actorKey: String(direction.actorKey), actionLimit: Number(direction.actionLimit), ...settlement, ...conversation,
      scheduling: {mode: scheduling.mode as 'natural' | 'round-robin', participantKeys: [...pool]}}
  }
  return {actorKey: String(direction.actorKey), actionLimit: Number(direction.actionLimit), ...settlement, ...conversation}
}
export interface ChatNarrativeBoundaryV1 {
  participantKeys: readonly string[]
  characterKeys: readonly string[]
  sceneKeys: readonly string[]
}
function fail(label: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_c7658b6ecb5bf583f58c40d0", `[chat-narrative] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(label)) }
function row(value: unknown, keys: string, label: string | SfProjectCopyFragment): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join(',') !== keys.split(',').sort().join(',')) fail(((sfDetailP0)=>new SfProjectCopyText("/source_53503bd9e906be2ac64f9da8",`${sfDetailP0} 字段无效`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Row
}
function text(value: unknown, label: string | SfProjectCopyFragment, max = 4000): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail(((sfDetailP02)=>new SfProjectCopyText("/source_03b5eba769dbe32192b29c4f",`${sfDetailP02} 内容无效`,{p0:sfDetailP02}))(sfCopyParameter(label)))
}
function key(value: unknown, label: string | SfProjectCopyFragment): asserts value is string {
  text(value, label, 160)
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(value)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_808345baa895e1cc492525e3",`${sfDetailP03} 不是稳定标识`,{p0:sfDetailP03}))(sfCopyParameter(label)))
}
function integer(value: unknown, label: string | SfProjectCopyFragment, min: number, max: number): asserts value is number {
  if (!Number.isSafeInteger(value) || Number(value) < min || Number(value) > max) fail(((sfDetailP04)=>new SfProjectCopyText("/source_5777b60ebcd7a3db65d896f2",`${sfDetailP04} 数值无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
}
function list(value: unknown, label: string | SfProjectCopyFragment, max: number): unknown[] {
  if (!Array.isArray(value) || value.length > max) fail(((sfDetailP05)=>new SfProjectCopyText("/source_8e3231629b05b4c3482cf1b0",`${sfDetailP05} 数量无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}
function members(value: unknown, allowed: readonly string[], label: string | SfProjectCopyFragment, nonempty = false): string[] {
  const values = list(value, label, allowed.length)
  if ((nonempty && !values.length) || new Set(values).size !== values.length
    || values.some(item => typeof item !== 'string' || !allowed.includes(item))) fail(((sfDetailP06)=>new SfProjectCopyText("/source_dca71a1d3abd121eef4a8f2b",`${sfDetailP06} 引用无效`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return values as string[]
}
function unique(rows: Row[], field: string, label: string | SfProjectCopyFragment) {
  rows.forEach(item => key(item[field], label))
  if (new Set(rows.map(item => item[field])).size !== rows.length) fail(((sfDetailP07)=>new SfProjectCopyText("/source_6330cb016560dcb01d1206bb",`${sfDetailP07} 重复`,{p0:sfDetailP07}))(sfCopyParameter(label)))
}
function sequence(value: unknown, initial: boolean, label: string | SfProjectCopyFragment) {
  integer(value, label, initial ? 0 : Number.MIN_SAFE_INTEGER, initial ? 0 : Number.MAX_SAFE_INTEGER)
}

function validateCommon(value: Row, boundary: ChatNarrativeBoundaryV1) {
  if (value.version !== 1 || !isSha256Hash(value.worldReleaseHash)) fail(new SfProjectCopyText("/source_92a8f3467207ffc928f51894",'版本或冻结世界 hash 无效'))
  if (!boundary.participantKeys.length || boundary.participantKeys.includes('player')
    || new Set(boundary.participantKeys).size !== boundary.participantKeys.length
    || boundary.participantKeys.length !== boundary.characterKeys.length) fail(new SfProjectCopyText("/source_86b5cd5f52ab5d43b11e819d",'参与角色边界无效'))
  parseChatPersonaV1(value.persona, boundary.characterKeys)
  return parseChatNarrativePermissionsV1(value.permissions)
}

export function parseChatNarrativePermissionsV1(value: unknown): ChatNarrativePermissionsV1 {
  const extra = ['allowActorSituationExpansion', 'allowPlayerFollowupSituations', 'allowActorThreadFollowups', 'maxDiscoveriesPerSituation', 'allowInquiryResults'].filter(key => value != null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, key)).map(key => ',' + key).join('')
  const permissions = row(value, 'mode,triggers,allowedNewFactKinds,maxNewFactsPerAction,maxActiveThreads,maxActionsPerTrigger,maxActionCharacters,intensity' + extra, new SfProjectCopyText("/source_8812788f5ab1f28d3958d134",'运行权限'))
  if (Object.prototype.hasOwnProperty.call(permissions, 'allowActorSituationExpansion') && typeof permissions.allowActorSituationExpansion !== 'boolean') fail(new SfProjectCopyText("/source_175a0613149103f8fb6fb72d",'角色推进授权无效'))
  if (Object.prototype.hasOwnProperty.call(permissions, 'allowPlayerFollowupSituations') && typeof permissions.allowPlayerFollowupSituations !== 'boolean') fail(new SfProjectCopyText("/source_baec3ca6a3b0b194f2d76db1",'新事项承接授权无效'))
  if (Object.prototype.hasOwnProperty.call(permissions, 'allowActorThreadFollowups') && typeof permissions.allowActorThreadFollowups !== 'boolean') fail(new SfProjectCopyText("/source_05a37d5ce06173c0b146db06",'既有事项接续授权无效'))
  if (permissions.allowInquiryResults !== undefined && typeof permissions.allowInquiryResults !== 'boolean') fail(new SfProjectCopyText("/source_fe4a997a6d541855c0bdaa54",'询问结果授权无效'))
  if (permissions.allowInquiryResults === true && permissions.allowActorSituationExpansion !== true) fail(new SfProjectCopyText("/source_555c7e97bfae605dd8973222",'询问结果需要角色情境推进授权'))
  if (permissions.allowActorThreadFollowups === true && permissions.allowActorSituationExpansion !== true) fail(new SfProjectCopyText("/source_3410c111b80e40f383cc9af6",'既有事项接续需要角色情境推进授权'))
  if (permissions.allowPlayerFollowupSituations === true && permissions.allowActorSituationExpansion !== true) fail(new SfProjectCopyText("/source_328cfe1eb2aa986f0a54cbc0",'新事项承接需要角色情境推进授权'))
  if (!['story', 'companionship'].includes(String(permissions.mode)) || !['everyday', 'tension', 'danger'].includes(String(permissions.intensity))) fail(new SfProjectCopyText("/source_4e8c95b8bd759f78bcad1019",'叙事节奏或事件强度无效'))
  if (permissions.maxDiscoveriesPerSituation !== undefined) {
    integer(permissions.maxDiscoveriesPerSituation, new SfProjectCopyText("/source_a4565167a9c1e6b25167e06a",'单次调查事实数'), 0, 3)
    if (Number(permissions.maxDiscoveriesPerSituation) > 0 && permissions.allowActorSituationExpansion !== true) fail(new SfProjectCopyText("/source_0924842e056c90a39595e518",'调查发现需要角色情境推进授权'))
  }
  members(permissions.triggers, CHAT_NARRATIVE_TRIGGERS_V1, new SfProjectCopyText("/source_336f12361cb7903f74fd9b58",'主动触发'), true)
  const kinds = members(permissions.allowedNewFactKinds, ['observation', 'object', 'place', 'temporary-character'], new SfProjectCopyText("/source_23a7489f288809e2d40ddf50",'私域新增事实类型'))
  integer(permissions.maxNewFactsPerAction, new SfProjectCopyText("/source_e6080ebb4868dbe02d5f3062",'单次新增事实'), 0, 5)
  if (permissions.allowInquiryResults === true && (!kinds.includes('observation') || Number(permissions.maxNewFactsPerAction) < 1)) fail(new SfProjectCopyText("/source_cff5f7ba26dab5b3dc82feb4",'询问结果须有至少一条观察事实记录额度'))
  if (!kinds.length && permissions.maxNewFactsPerAction !== 0) fail(new SfProjectCopyText("/source_aaaf6db5854d4b93f8d15da6",'未授权创作类型却分配了新增事实预算'))
  integer(permissions.maxActiveThreads, new SfProjectCopyText("/source_ae917537d68b5bd52f368996",'活跃剧情线上限'), 1, 8)
  integer(permissions.maxActionsPerTrigger, new SfProjectCopyText("/source_b5eec69df0d41d4cbb722c69",'触发动作上限'), 1, 3)
  integer(permissions.maxActionCharacters, new SfProjectCopyText("/source_add12ef9fd41e57c347ff5c2",'单次表达长度'), 100, 8000)
  return structuredClone(value) as ChatNarrativePermissionsV1
}

function validateSituation(value: unknown, boundary: ChatNarrativeBoundaryV1, initial: boolean, maxActiveThreads: number) {
  const situation = row(value, 'situationKey,sceneKey,title,location,timeLabel,seed,facts,goals,beliefs,threads,possibilities', new SfProjectCopyText("/source_fc20f2e4fe25a2036ee623ce",'情境'))
  key(situation.situationKey, new SfProjectCopyText("/source_d8d052d2333696e5238fe877",'情境标识'))
  if (!boundary.sceneKeys.includes(String(situation.sceneKey))) fail(new SfProjectCopyText("/source_01903844efd0174669a9cd4c",'情境引用了包外场景'))
  for (const field of ['title', 'location', 'timeLabel']) text(situation[field], ((sfDetailP08)=>new SfProjectCopyText("/source_a8938ea81b6a0abc455864b9",`情境 ${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(field)), 1000)
  const seed = row(situation.seed, 'text,origin,sourceEventSequence,sourceThreadKey', new SfProjectCopyText("/source_0cab44c280b8dcccfc01c978",'情境种子'))
  text(seed.text, new SfProjectCopyText("/source_0cab44c280b8dcccfc01c978",'情境种子'))
  if (!['author-confirmed', 'player-request', 'continued-thread', 'player-followup'].includes(String(seed.origin))) fail(new SfProjectCopyText("/source_2806777557d7f6a674f38321",'种子来源无效'))
  sequence(seed.sourceEventSequence, initial, new SfProjectCopyText("/source_ebcfa53f8e521a09f3690b4d",'种子事件'))
  if (initial && seed.origin !== 'author-confirmed') fail(new SfProjectCopyText("/source_c9d091b546a6ce71004e6c15",'初始情境必须来自作者确认'))
  if (seed.origin === 'continued-thread') key(seed.sourceThreadKey, new SfProjectCopyText("/source_f95eeaf21783ea734c2bdb54",'种子剧情线'))
  else if (seed.sourceThreadKey !== null) fail(new SfProjectCopyText("/source_7c2ad5559300f6da3988248f",'种子剧情线来源与类型不符'))
  if (seed.origin !== 'author-confirmed' && seed.sourceEventSequence === 0) fail(new SfProjectCopyText("/source_0a02c69531d54a061f340f88",'运行情景请求缺少真实事件'))
  const viewers = ['player', ...boundary.participantKeys]
  const facts = list(situation.facts, new SfProjectCopyText("/source_24c5e9988ddaaf2d8e587dc0",'情境事实'), initial ? CHAT_INITIAL_FACT_CAPACITY_V1 : CHAT_HISTORY_CAPACITY_V1.facts).map(item => row(item, 'factKey,text,audienceKeys,origin,sourceKnowledgeKey,sourceEventSequence' + (item != null && typeof item === 'object' && Object.prototype.hasOwnProperty.call(item, 'discovery') ? ',discovery' : ''), new SfProjectCopyText("/source_24c5e9988ddaaf2d8e587dc0",'情境事实')))
  if (!facts.length) fail(new SfProjectCopyText("/source_1f8f372f63512f5b5fee056d",'情境缺少确定背景事实'))
  unique(facts, 'factKey', new SfProjectCopyText("/source_3c65e8d5ea1d82a2ff2bb7a3",'事实标识'))
  for (const fact of facts) {
    text(fact.text, new SfProjectCopyText("/source_932ec54e1387791214fa40a8",'事实'), 7900); members(fact.audienceKeys, viewers, new SfProjectCopyText("/source_b566e6deaf74218b64168756",'事实知情者'))
    if (!['reviewed-world', 'author-private', 'runtime-consequence', 'runtime-situation'].includes(String(fact.origin))) fail(new SfProjectCopyText("/source_833cf5504b6dcab940fa10c2",'事实来源无效'))
    if (fact.origin === 'reviewed-world') text(fact.sourceKnowledgeKey, new SfProjectCopyText("/source_38faceef0797ddbbe9f848b2",'世界事实证据'), 160)
    else if (fact.sourceKnowledgeKey !== null) fail(new SfProjectCopyText("/source_adb8f513684fdce8363c7328",'私域事实不能伪造世界证据'))
    sequence(fact.sourceEventSequence, initial, new SfProjectCopyText("/source_814c7e31e3b8430f33ff8936",'事实事件'))
    const runtimeFact = fact.origin === 'runtime-consequence' || fact.origin === 'runtime-situation'
    if (runtimeFact && (initial || fact.sourceEventSequence === 0)) fail(new SfProjectCopyText("/source_a0a46de70f59ced1e312b31b",'运行事实必须引用已提交事件'))
    if (!runtimeFact && fact.sourceEventSequence !== 0) fail(new SfProjectCopyText("/source_61b879f54a16520a141d8dbb",'初始事实不能伪造运行事件来源'))
  }
  const factKeys = facts.map(fact => String(fact.factKey))
  const evidence = (item: Row, audiences: string[], label: string | SfProjectCopyFragment) => {
    const selected = members(item.evidenceFactKeys, factKeys, ((sfDetailP09)=>new SfProjectCopyText("/source_a512772e4f6d38cad1222473",`${sfDetailP09}依据`,{p0:sfDetailP09}))(sfCopyParameter(label)))
    if (selected.some(id => audiences.some(viewer => !(facts.find(f => f.factKey === id)!.audienceKeys as string[]).includes(viewer)))) fail(((sfDetailP010)=>new SfProjectCopyText("/source_7464932ea53e07342bb46620",`${sfDetailP010}引用了视角不可知的事实`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  }
  const actor = (item: Row, label: string | SfProjectCopyFragment) => {
    if (!boundary.participantKeys.includes(String(item.actorKey))) fail(((sfDetailP011)=>new SfProjectCopyText("/source_b996803460661acfa696c451",`${sfDetailP011}不能替玩家或包外角色设定内心`,{p0:sfDetailP011}))(sfCopyParameter(label)))
    evidence(item, [String(item.actorKey)], label)
  }
  const goals = list(situation.goals, new SfProjectCopyText("/source_42196118985fe0842321011b",'角色目标'), initial ? 32 : CHAT_HISTORY_CAPACITY_V1.goals).map(item => row(item, 'goalKey,actorKey,desire,concern,boundary,evidenceFactKeys,status,updatedSequence'
    + (item != null && typeof item === 'object' && Object.prototype.hasOwnProperty.call(item, 'commitments') ? ',commitments' : '')
    + (item != null && typeof item === 'object' && Object.prototype.hasOwnProperty.call(item, 'playerPause') ? ',playerPause' : ''), new SfProjectCopyText("/source_42196118985fe0842321011b",'角色目标')))
  if (!goals.length) fail(new SfProjectCopyText("/source_bffa17ba3c2de33f425dbdf1",'情境缺少角色自身目标'))
  unique(goals, 'goalKey', new SfProjectCopyText("/source_21d3b9dca61a942aeb76e0f5",'目标标识'))
  for (const goal of goals) {
    actor(goal, new SfProjectCopyText('/source_42196118985fe0842321011b', '角色目标'))
    for (const field of ['desire', 'concern', 'boundary']) text(goal[field], ((sfDetailP012)=>new SfProjectCopyText("/source_7410f266d86da141b520d4dc",`目标 ${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(field)))
    if (!['active', 'paused', 'fulfilled', 'abandoned'].includes(String(goal.status)) || initial && goal.status !== 'active') fail(new SfProjectCopyText("/source_e098fd06b4d9e29b604c1f34",'目标状态无效'))
    sequence(goal.updatedSequence, initial, new SfProjectCopyText("/source_a1e5b6b77dc4a3345d7a8af0",'目标事件'))
    validateChatGoalPlayerPauseV1(goal.playerPause, {initial, status: String(goal.status), updatedSequence: Number(goal.updatedSequence), threadKeys: Array.isArray(situation.threads) ? situation.threads.map(t => t?.threadKey) : []})
    validateChatGoalCommitmentsV1(goal.commitments, {actorKey: String(goal.actorKey), viewers, goalStatus: String(goal.status), updatedSequence: Number(goal.updatedSequence), initial})
  }
  const beliefs = list(situation.beliefs, new SfProjectCopyText("/source_c80addd06e507da47f2aac98",'角色猜测'), 64).map(item => row(item, 'beliefKey,actorKey,text,evidenceFactKeys,updatedSequence', new SfProjectCopyText("/source_c80addd06e507da47f2aac98",'角色猜测')))
  unique(beliefs, 'beliefKey', new SfProjectCopyText("/source_c621139ab7c0c8b6333785b4",'猜测标识'))
  for (const belief of beliefs) { actor(belief, new SfProjectCopyText('/source_c80addd06e507da47f2aac98', '角色猜测')); text(belief.text, new SfProjectCopyText("/source_d945ba1f41bc37e2cf2064f6",'猜测')); sequence(belief.updatedSequence, initial, new SfProjectCopyText("/source_145d0d322c386c41a3940961",'猜测事件')) }
  const threads = list(situation.threads, new SfForwardedCopy("/source_131a8cbc72bdbe2fb8f062f2",'剧情线'), initial ? 64 : CHAT_HISTORY_CAPACITY_V1.threads).map(item => row(item, 'threadKey,title,question,audienceKeys,participantKeys,evidenceFactKeys,closureSignals,status,updatedSequence', new SfForwardedCopy("/source_131a8cbc72bdbe2fb8f062f2",'剧情线')))
  unique(threads, 'threadKey', new SfProjectCopyText("/source_e80e406def498601e5f932e6",'剧情线标识'))
  for (const thread of threads) {
    text(thread.title, new SfProjectCopyText("/source_bc75d5e93f90234bec321943",'剧情线标题'), 1000); text(thread.question, new SfProjectCopyText("/source_d0b690815bb48671c454d5fd",'未解决问题'))
    const audience = members(thread.audienceKeys, viewers, new SfProjectCopyText("/source_c080cb25b5ea5bf812b6f100",'剧情线知情者'))
    members(thread.participantKeys, boundary.participantKeys, new SfProjectCopyText("/source_738b0b9861f72baf4bf1260a",'剧情线涉及角色'), true)
    evidence(thread, audience, new SfProjectCopyText('/source_131a8cbc72bdbe2fb8f062f2', '剧情线'))
    const signals = list(thread.closureSignals, new SfProjectCopyText("/source_928c13a67271253e7bd86d72",'收束条件'), 8)
    if (!signals.length) fail(new SfProjectCopyText("/source_f639bcbff7f90e6281eee5ab",'剧情线缺少可收束条件'))
    signals.forEach(item => text(item, new SfProjectCopyText("/source_928c13a67271253e7bd86d72",'收束条件'), 1000))
    if (!(CHAT_THREAD_STATUSES_V1 as readonly string[]).includes(String(thread.status)) || initial && thread.status !== 'open') fail(new SfProjectCopyText("/source_c070cf45f8713e5fc197f66c",'剧情线状态无效'))
    sequence(thread.updatedSequence, initial, new SfProjectCopyText("/source_265d6d8a2c3a09abad57b68e",'剧情线事件'))
  }
  if (!initial) assertChatHistoryCapacityV1(situation as unknown as ChatSituationV1)
  if (threads.filter(t => t.status === 'open' || t.status === 'blocked').length > maxActiveThreads) fail(new SfProjectCopyText("/source_ea0cbc83d9e9a05e859fd089",'活跃剧情线超出授权上限'))
  if (seed.origin === 'continued-thread' && !threads.some(t => t.threadKey === seed.sourceThreadKey)) fail(new SfProjectCopyText("/source_0c6c1627db9c3e15799095c9",'种子引用了不存在的剧情线'))
  for (const possibility of list(situation.possibilities, new SfProjectCopyText("/source_9cb0fd2471965288aaaafd04",'发展可能'), 32)) {
    const item = row(possibility, 'actorKey,text,evidenceFactKeys', new SfProjectCopyText("/source_9cb0fd2471965288aaaafd04",'发展可能'))
    actor(item, new SfProjectCopyText('/source_9cb0fd2471965288aaaafd04', '发展可能')); text(item.text, new SfProjectCopyText("/source_9cb0fd2471965288aaaafd04",'发展可能'))
  }
}

export function parseFrozenChatNarrativeV1(value: unknown, input: ChatNarrativeBoundaryV1 & {source: FrozenChatSourceProjectionV1}): FrozenChatNarrativeV1 {
  const parsed = row(value, 'schema,version,worldReleaseHash,persona,permissions,initialSituation', new SfProjectCopyText("/source_0cfc04b238be535eef00c033",'初始叙事合同'))
  if (parsed.schema !== 'storyforge.chat-narrative-content') fail(new SfProjectCopyText("/source_505c31eef0f18529f6ca973a",'初始叙事合同类型无效'))
  const permissions = validateCommon(parsed, input)
  if (parsed.worldReleaseHash !== input.source.worldReleaseHash) fail(new SfProjectCopyText("/source_524c2eddc0c403b50fa80696",'叙事情境与已确认来源世界不同'))
  validateSituation(parsed.initialSituation, input, true, Number(permissions.maxActiveThreads))
  const content = structuredClone(value) as FrozenChatNarrativeV1
  for (const fact of content.initialSituation.facts) validateChatFactDiscoveryRuleV1(fact, content.initialSituation.facts, input, content.permissions.maxDiscoveriesPerSituation ?? 0)
  if (content.persona.source?.resourceKey !== input.source.playerCharacterSource?.resourceKey
    || content.persona.source?.sourceHash !== input.source.playerCharacterSource?.sourceHash) fail(new SfProjectCopyText("/source_4d7a3977a9d23fcb35edcadd",'玩家人物与冻结来源证据不一致'))
  for (const fact of content.initialSituation.facts.filter(item => item.origin === 'reviewed-world')) {
    const source = input.source.knowledge.find(item => item.key === fact.sourceKnowledgeKey)
    if (!source || !['identity', 'knowledge'].includes(source.source.purpose) || source.content !== fact.text
      || fact.audienceKeys.some(viewer => !source.audienceKeys.includes(viewer))) fail(new SfProjectCopyText("/source_34079651c9dc314d798856dc",'情境世界事实缺少原文证据、用途不符或扩大了知情者'))
    if (source.source.unit && [...fact.audienceKeys].sort().join('\0') !== [...source.audienceKeys].sort().join('\0')) fail(new SfProjectCopyText("/source_d2a3187e66c3022600cb795d",'已确认事实单位的初始知情范围必须完整保留'))
    if (fact.discovery && !source.discovery) fail(new SfProjectCopyText("/source_ee9751459fff23a8ebf19fc8",'世界隐情没有来源级发现授权'))
    if (source.discovery) {
      const rule = fact.discovery, authorization = source.discovery
      const prerequisites = rule?.prerequisiteFactKeys.map(key => content.initialSituation.facts.find(f => f.factKey === key)) ?? []
      if (!rule || rule.condition !== authorization.condition || rule.sceneKey !== content.initialSituation.sceneKey
        || [...fact.audienceKeys].sort().join('\0') !== [...source.audienceKeys].sort().join('\0')
        || [...rule.actorKeys].sort().join('\0') !== [...authorization.actorKeys].sort().join('\0')
        || prerequisites.some(f => f?.origin !== 'reviewed-world')
        || prerequisites.map(f => f!.sourceKnowledgeKey).sort().join('\0') !== [...authorization.prerequisiteKnowledgeKeys].sort().join('\0')) fail(new SfProjectCopyText("/source_b758cc7a951cc20fa4c391ad",'世界隐情发现条件、角色或前提必须逐项保留作者来源授权'))
    }
  }
  for (const source of input.source.knowledge.filter(item => item.discovery || item.source.unit)) {
    if (content.initialSituation.facts.filter(f => f.origin === 'reviewed-world' && f.sourceKnowledgeKey === source.key).length !== 1) fail(new SfProjectCopyText("/source_7f556aea5d707b1b371ba349",'每条已授权世界隐情必须保留唯一原文事实与发现条件'))
  }
  return content
}

export function createChatNarrativeStateV1(content: FrozenChatNarrativeV1): ChatNarrativeStateV1 {
  return structuredClone({schema: 'storyforge.chat-narrative-state', version: 1, worldReleaseHash: content.worldReleaseHash,
    persona: content.persona, permissions: content.permissions, situation: content.initialSituation, revision: 0, lastEventSequence: 0, triggers: []})
}

export function parseChatNarrativeStateV1(value: unknown, boundary: ChatNarrativeBoundaryV1): ChatNarrativeStateV1 {
  const extra = ['pendingSituation', 'pendingEdit', 'excludedMessageIds', 'discoveryHistory', 'inquiryHistory', 'memoryReconciliations', 'sceneTransitions', 'factEvidence', 'resolutionEvidence'].filter(key => value != null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, key)).map(key => ',' + key).join('')
  const parsed = row(value, 'schema,version,worldReleaseHash,persona,permissions,situation,revision,lastEventSequence,triggers' + extra, new SfProjectCopyText("/source_1e826ebf9648a49f2db1d374",'叙事状态'))
  if (parsed.schema !== 'storyforge.chat-narrative-state') fail(new SfProjectCopyText("/source_915dfa1d80423abb9bd3009b",'叙事状态类型无效'))
  const permissions = validateCommon(parsed, boundary)
  integer(parsed.revision, new SfProjectCopyText("/source_19d14c8dff817555c66b18dd",'叙事 revision'), 0, Number.MAX_SAFE_INTEGER)
  sequence(parsed.lastEventSequence, false, new SfProjectCopyText("/source_e91e37f5669083bbe78f098d",'叙事状态头'))
  if (parsed.revision === 0 && parsed.lastEventSequence !== 0 || parsed.revision !== 0 && parsed.lastEventSequence === 0) fail(new SfProjectCopyText("/source_5e5862a8320f16ae5d1614c6",'叙事版本与事件头不符'))
  validateSituation(parsed.situation, boundary, parsed.revision === 0, Number(permissions.maxActiveThreads))
  const state = structuredClone(value) as ChatNarrativeStateV1
  validateChatMemoryReconciliationRecordsV1(state, boundary.participantKeys)
  validateChatSceneTransitionRecordsV1(state, boundary)
  if (state.situation.seed.origin === 'player-followup' && state.permissions.allowPlayerFollowupSituations !== true) fail(new SfProjectCopyText("/source_1a50d03224cae979b5dc6b72",'新事项情境缺少作品授权'))
  for (const fact of state.situation.facts) validateChatFactDiscoveryRuleV1(fact, state.situation.facts, boundary, state.permissions.maxDiscoveriesPerSituation ?? 0)
  const triggers = list(parsed.triggers, new SfProjectCopyText("/source_237725450a7158d368f8d271",'主动触发记录'), 5000).map(item => row(item, 'kind,requestedSequence,sourceEventSequence,seed,status,actionSequences'
    + ['direction', 'controlHandoff'].filter(key => item && typeof item === 'object' && Object.prototype.hasOwnProperty.call(item, key)).map(key => `,${key}`).join(''), new SfProjectCopyText("/source_237725450a7158d368f8d271",'主动触发记录')))
  if (state.revision === 0 && triggers.length) fail(new SfProjectCopyText("/source_355c90e24af38a702c8ffdb0",'初始情境不能伪造触发历史'))
  const seen = new Set<number>()
  for (const [index, trigger] of triggers.entries()) {
    members([trigger.kind], state.permissions.triggers, new SfProjectCopyText("/source_80e6949adb1bcad101fed81c",'触发授权'), true)
    sequence(trigger.requestedSequence, false, new SfProjectCopyText("/source_0f261484624f77e7829c100e",'触发事件'))
    sequence(trigger.sourceEventSequence, false, new SfProjectCopyText("/source_9c7eab72d0e13d1491c77216",'触发来源'))
    if (trigger.requestedSequence === 0 || seen.has(Number(trigger.requestedSequence))) fail(new SfProjectCopyText("/source_f553d24a535cc877d6926cfc",'主动触发事件重复或无效'))
    seen.add(Number(trigger.requestedSequence))
    if (trigger.sourceEventSequence !== 0 && Number(trigger.sourceEventSequence) >= Number(trigger.requestedSequence)) fail(new SfProjectCopyText("/source_4ae91754c781376a24809003",'主动触发来源尚未发生'))
    if (index > 0 && Number(trigger.requestedSequence) <= Number(triggers[index - 1].requestedSequence)) fail(new SfProjectCopyText("/source_6d1ee24c364277a8dded2f21",'主动触发顺序无效'))
    if (!['ready', 'waiting-player', 'complete', 'cancelled'].includes(String(trigger.status))) fail(new SfProjectCopyText("/source_ffcb9462384ae4ac18bcfd9b",'主动触发状态无效'))
    if (index < triggers.length - 1 && ['ready', 'waiting-player'].includes(String(trigger.status))) fail(new SfProjectCopyText("/source_b060c2b215570db03037a25c",'旧主动触发仍在等待执行'))
    if (trigger.kind === 'player-seed') text(trigger.seed, new SfProjectCopyText("/source_a7add78c995cefc13407a2b9",'玩家情境请求'))
    else if (trigger.seed !== null) fail(new SfProjectCopyText("/source_48969e91b2c0e79e8fb1cf5c",'非情境请求不能添加种子'))
    const direction = trigger.direction === undefined ? undefined : parseChatTurnDirectionV1(trigger.direction, boundary.participantKeys, state.permissions.maxActionsPerTrigger)
    const limit = direction?.actionLimit ?? state.permissions.maxActionsPerTrigger
    const actions = list(trigger.actionSequences, new SfProjectCopyText("/source_f0775286869246b7fd144d4f",'触发内行动'), limit)
    actions.forEach((value, i) => {
      sequence(value, false, new SfProjectCopyText("/source_9523f28ab76badd28c858ac5",'行动事件'))
      if (Number(value) <= Number(i ? actions[i - 1] : trigger.requestedSequence)) fail(new SfProjectCopyText("/source_375a4d2ca303cb0f95a02df7",'行动事件顺序无效'))
    })
    if (trigger.status === 'ready' && actions.length >= limit && !(direction?.settleSituationVersion === 1
      && state.permissions.allowActorSituationExpansion === true
      && state.pendingSituation?.sourceEventSequence === actions[actions.length - 1])) fail(new SfProjectCopyText("/source_b7c443ad2e09691a7f8a9d62",'主动触发已耗尽动作预算'))
    if (trigger.controlHandoff !== undefined) {
      const handoff = parseChatControlHandoffRecordV1(trigger.controlHandoff, state.triggers[index], boundary.participantKeys)
      if (index < triggers.length - 1 && handoff.sequence >= Number(triggers[index + 1].requestedSequence)) fail(new SfProjectCopyText("/source_5be2e0070846b7161c1eebdf",'交还控制越过下一轮触发'))
    }
    if (trigger.status === 'waiting-player' && !actions.length && trigger.controlHandoff === undefined) fail(new SfProjectCopyText("/source_a97c12c8644601e605008558",'等待玩家缺少角色行动或已审查的交还控制'))
  }
  if (state.pendingSituation !== undefined) {
    const hasPurpose = Object.prototype.hasOwnProperty.call(state.pendingSituation, 'purpose')
    const followup = state.pendingSituation.purpose === 'player-followup'
    const inquiry = state.pendingSituation.purpose === 'inquiry-result'
    const pending = row(state.pendingSituation, 'threadKey,direction,evidenceFactKeys,evidenceExcerpt,actorKey,goalKey,sourceEventSequence' + (hasPurpose ? ',purpose' : '') + (followup ? ',playerEventSequence,playerExcerpt' : '') + (inquiry ? ',respondentFactKey,respondentExcerpt,respondentName' : ''), new SfProjectCopyText("/source_ec3ccdcefd4213a547af3f27",'待推进事项'))
    if (inquiry) {
      assertChatInquiryRespondentReferenceV1(pending)
      if (state.permissions.allowInquiryResults !== true) fail(new SfProjectCopyText("/source_0a2c671bffaba9a13b4d7898",'待询问结果未经作品授权'))
    }
    if (hasPurpose && !['observation-result', 'player-followup', 'inquiry-result'].includes(String(pending.purpose))) fail(new SfProjectCopyText("/source_dfd832d0749f6315edc357f0",'待推进事项用途无效'))
    key(pending.actorKey, new SfProjectCopyText("/source_3ccecffff9173ed201fbaba4",'推进角色'))
    if (followup) {
      if (pending.goalKey !== null || pending.threadKey !== null || state.permissions.allowPlayerFollowupSituations !== true
        || state.situation.goals.some(g => g.actorKey === pending.actorKey && ['active', 'paused'].includes(g.status))) fail(new SfProjectCopyText("/source_9853bebe2572658fd961523b",'新事项必须承接已收束角色且具有单独授权'))
      sequence(pending.playerEventSequence, false, new SfProjectCopyText("/source_0603c991ca81aeb1e50ab8d1",'新事项玩家来源')); text(pending.playerExcerpt, new SfProjectCopyText("/source_b9537bd1346fb1df776d05d1",'新事项玩家原话'), 1200)
      if (pending.playerEventSequence === 0 || !state.triggers.some(t => t.kind === 'player-response'
        && t.sourceEventSequence === pending.playerEventSequence && t.actionSequences[0] === pending.sourceEventSequence)) fail(new SfProjectCopyText("/source_426e31cd50e0ca27145a12db",'新事项缺少本轮玩家回应的已审查行动'))
    } else {key(pending.goalKey, new SfProjectCopyText("/source_8c2319f511135b48b5ab2689",'推进目标')); key(pending.threadKey, new SfProjectCopyText("/source_1a8dbdc58498c9f5e8d0c1fe",'推进剧情线'))}
    text(pending.direction, new SfProjectCopyText("/source_f9c21545c4c092e5c3c13b24",'推进方向'), 1200); text(pending.evidenceExcerpt, new SfProjectCopyText("/source_596d6a359cc4b690b721c20f",'推进表达依据'), 1200)
    sequence(pending.sourceEventSequence, false, new SfProjectCopyText("/source_772eff34c729453dfb4074eb",'推进来源事件'))
    if (state.revision === 0 || state.permissions.allowActorSituationExpansion !== true
      || pending.sourceEventSequence === 0 || !state.triggers.some(t => t.actionSequences.includes(Number(pending.sourceEventSequence)))) fail(new SfProjectCopyText("/source_d6912b231a380330cbcbe8a0",'待推进事项缺少授权或已审查行动'))
    if (!followup && (!state.situation.goals.some(g => g.goalKey === pending.goalKey && g.actorKey === pending.actorKey && g.status === 'active')
      || !state.situation.threads.some(t => t.threadKey === pending.threadKey && t.participantKeys.includes(String(pending.actorKey))
        && t.audienceKeys.includes(String(pending.actorKey)) && ['open', 'blocked'].includes(t.status)))) fail(new SfProjectCopyText("/source_95585d824ca1f567afa666df",'待推进事项不属于角色的未完成事项'))
    members(pending.evidenceFactKeys, state.situation.facts.filter(f => f.audienceKeys.includes(String(pending.actorKey))).map(f => f.factKey), new SfProjectCopyText("/source_ba8545301c33bc64c0b5e55c",'推进事实依据'), true)
    if (pending.purpose === 'observation-result' && !state.situation.facts.some(f => f.origin === 'runtime-consequence' && f.sourceEventSequence === pending.sourceEventSequence
      && (pending.evidenceFactKeys as string[]).includes(f.factKey) && String(pending.evidenceExcerpt).includes(f.text))) fail(new SfProjectCopyText("/source_5855dd26a32ba791278fde30",'待观察结果缺少同一已完成行动的事实依据'))
  }
  if (state.pendingEdit !== undefined) {
    validateChatMessageEditDraftV1(state.pendingEdit, {playerKey: 'player', profiles: boundary.participantKeys.map(participantKey => ({participantKey}))}, state.permissions.maxActionCharacters)
    if (state.pendingEdit.requestedSequence > state.lastEventSequence && state.pendingEdit.requestedSequence !== 0) fail(new SfProjectCopyText("/source_35a089b72106aa2f8c2c4be6",'改写引用尚未发生'))
  }
  if (state.excludedMessageIds !== undefined) {
    const ids = list(state.excludedMessageIds, new SfProjectCopyText("/source_b6af1409033f2701d42f8337",'排除消息'), 5000)
    ids.forEach(id => text(id, new SfProjectCopyText("/source_cc6b550779df3d6550913dea",'排除消息 ID'), 200))
    if (new Set(ids).size !== ids.length) fail(new SfProjectCopyText("/source_3d8fdf50b25ae2508914b013",'排除消息 ID 重复'))
  }
  const sequences = [state.pendingSituation?.sourceEventSequence ?? 0, state.pendingSituation?.purpose === 'player-followup' ? state.pendingSituation.playerEventSequence : 0, state.situation.seed.sourceEventSequence, ...state.situation.facts.map(f => f.sourceEventSequence),
    ...state.situation.goals.map(g => g.updatedSequence), ...chatCommitmentSequencesV1(state.situation.goals), ...chatPlayerPauseSequencesV1(state.situation.goals), ...state.situation.beliefs.map(b => b.updatedSequence), ...state.situation.threads.map(t => t.updatedSequence),
    ...state.triggers.flatMap(t => [t.requestedSequence, t.sourceEventSequence, ...t.actionSequences, t.controlHandoff?.sequence ?? 0, t.controlHandoff?.sourceSequence ?? 0])]
  if (sequences.some(seq => seq !== 0 && (state.lastEventSequence === 0 || seq > state.lastEventSequence))) fail(new SfProjectCopyText("/source_518b0523df5ba4f1f42eaf95",'叙事状态含尚未发生的事件引用'))
  validateChatDiscoveryHistoryV1(state)
  validateChatInquiryHistoryV1(state, boundary)
  validateChatFactEvidenceV1(state, boundary.participantKeys)
  validateChatResolutionEvidenceV1(state, boundary.participantKeys)
  return state
}

/** Never expose the seed, coordinator-only truth, or other roles' goals/possibilities. */
export function chatNarrativeViewV1(state: ChatNarrativeStateV1, viewerKey: string) {
  const situation = state.situation
  const activeTrigger = state.triggers.slice(-1)[0]
  const triggerView = activeTrigger ? (({controlHandoff: _controlHandoff, ...trigger}) => ({...trigger, seed: null}))(activeTrigger) : null
  return structuredClone({
    situationKey: situation.situationKey, sceneKey: situation.sceneKey, title: situation.title, location: situation.location, timeLabel: situation.timeLabel,
    persona: state.persona,
    permissions: state.permissions,
    ...chatTurnAudienceGuidanceV1(state.triggers[state.triggers.length - 1]?.direction),
    facts: situation.facts.filter(f => f.audienceKeys.includes(viewerKey)).map(({discovery: _rule, ...fact}) => fact),
    ...(state.discoveryHistory?.some(record => record.actorKey === viewerKey) ? {investigations: chatActorInvestigationResultsV1(state, viewerKey)} : {}),
    ...(state.inquiryHistory?.some(record => record.audienceKeys.includes(viewerKey)) ? {inquiryReplies: chatInquiryRepliesV1(state, viewerKey)} : {}),
    goals: situation.goals.filter(g => g.actorKey === viewerKey),
    beliefs: situation.beliefs.filter(b => b.actorKey === viewerKey),
    threads: situation.threads.filter(t => t.audienceKeys.includes(viewerKey)),
    possibilities: situation.possibilities.filter(p => p.actorKey === viewerKey),
    ...(state.pendingSituation?.actorKey === viewerKey ? {pendingSituation: state.pendingSituation} : {}),
    ...(state.pendingEdit && [state.pendingEdit.actorKey, 'player'].includes(viewerKey) ? {pendingEdit: state.pendingEdit} : {}),
    // A scene-setting request can contain coordinator-only directions. Roles
    // receive the constructed view, never the player's raw backstage request.
    trigger: triggerView,
  })
}

export function rebaseChatNarrativeStateV1(state: ChatNarrativeStateV1, rebase: (sequence: number) => number): void {
  state.lastEventSequence = rebase(state.lastEventSequence)
  if (state.pendingEdit) state.pendingEdit.requestedSequence = rebase(state.pendingEdit.requestedSequence)
  if (state.pendingSituation) state.pendingSituation.sourceEventSequence = rebase(state.pendingSituation.sourceEventSequence)
  if (state.pendingSituation?.purpose === 'player-followup') state.pendingSituation.playerEventSequence = rebase(state.pendingSituation.playerEventSequence)
  state.situation.seed.sourceEventSequence = rebase(state.situation.seed.sourceEventSequence)
  for (const fact of state.situation.facts) fact.sourceEventSequence = rebase(fact.sourceEventSequence)
  for (const record of state.memoryReconciliations ?? []) {record.sourceSequence = rebase(record.sourceSequence); record.sequence = rebase(record.sequence)}
  for (const record of state.sceneTransitions ?? []) {record.requested.sequence = rebase(record.requested.sequence); record.arrived.sequence = rebase(record.arrived.sequence)}
  for (const record of state.discoveryHistory ?? []) {record.actionSequence = rebase(record.actionSequence); record.discoverySequence = rebase(record.discoverySequence)}
  for (const record of state.inquiryHistory ?? []) {record.questionSequence = rebase(record.questionSequence); record.resultSequence = rebase(record.resultSequence)}
  for (const item of [...state.situation.goals, ...state.situation.beliefs, ...state.situation.threads]) item.updatedSequence = rebase(item.updatedSequence)
  rebaseChatCommitmentsV1(state.situation.goals, rebase)
  rebaseChatPlayerPausesV1(state.situation.goals, rebase)
  for (const trigger of state.triggers) {
    trigger.requestedSequence = rebase(trigger.requestedSequence)
    trigger.sourceEventSequence = rebase(trigger.sourceEventSequence)
    trigger.actionSequences = trigger.actionSequences.map(rebase)
    if (trigger.controlHandoff) {
      trigger.controlHandoff.sequence = rebase(trigger.controlHandoff.sequence)
      trigger.controlHandoff.sourceSequence = rebase(trigger.controlHandoff.sourceSequence)
    }
  }
}

export type ChatNarrativeViewV1 = ReturnType<typeof chatNarrativeViewV1>
export type { ChatSituationV1 }
