import { ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import type { ProductRuntimeCommandEnvelopeV1 } from '../product/runtime-command-id'
import {
  applyProductRuntimeEvent,
  hashStateJson,
  normalizeCommandId,
  parseEventPayload,
  parseProductRuntimeState,
  readSessionEvents,
  replayProductRuntimeEvents,
  stableJson,
  type JsonObject,
} from '../product/runtime-core'
import type { AiTownMajorChangeKindV1, AiTownRuntimeStateV1, ProductRuntimeEvent, ProductRuntimeEventType, ProductRuntimeSession, ProductRuntimeState } from '../types'
import {
  aiTownMajorChangeEligibilityV1,
  availableAiTownEventSeedsV1,
  isAiTownLocationReachableV1,
  nextAiTownSlotV1,
} from './runtime'

export type AiTownPlayerActionKindV1 = 'talk' | 'help' | 'work' | 'gift' | 'cook' | 'care' | 'observe'
export type AiTownCommitAuthorityV1 = (session: ProductRuntimeSession, transaction: Transaction) => Promise<void>

async function appendAiTownCommand(
  input: ProductRuntimeCommandEnvelopeV1 & {
    type: Extract<ProductRuntimeEventType, `town.${string}`>
    actorKey?: string | null
    targetKey?: string | null
    buildPayload(state: AiTownRuntimeStateV1, sequence: number, events: ProductRuntimeEvent[], runtimeState: ProductRuntimeState): JsonObject
  },
  assertCommitAuthority?: AiTownCommitAuthorityV1,
): Promise<ProductRuntimeEvent> {
  const commandId = normalizeCommandId(input.commandId)
  const baseStateHash = input.baseStateHash.trim()
  if (!Number.isInteger(input.baseSequence) || input.baseSequence < 0) throw new SfProjectCopyError("/source_29fae12b159ce66399c378c8", '[ai-town] baseSequence 无效')
  if (!/^[a-f0-9]{64}$/.test(baseStateHash)) throw new SfProjectCopyError("/source_0b870847e796fc4b20fee39d", '[ai-town] baseStateHash 无效')
  const previewSession = await db.productRuntimeSessions.get(input.sessionId)
  if (!previewSession || previewSession.kind !== 'ai-town') throw new SfProjectCopyError("/source_0a86f7aab9f453bd07b57708", '[ai-town] 正式 AI 小镇会话不存在')
  const previewEvents = await readSessionEvents(previewSession)
  const previewState = replayProductRuntimeEvents(parseProductRuntimeState(previewSession.initialStateJson), previewEvents)
  const previewStateHash = await hashStateJson(JSON.stringify(previewState))
  return db.transaction('rw', [db.productRuntimeSessions, db.productRuntimeEvents, ...(assertCommitAuthority ? [db.projects] : [])], async transaction => {
    const sessions = transaction.table<ProductRuntimeSession, number>(db.productRuntimeSessions.name)
    const eventsTable = transaction.table<ProductRuntimeEvent, number>(db.productRuntimeEvents.name)
    const session = await sessions.get(input.sessionId)
    if (!session || session.kind !== 'ai-town') throw new SfProjectCopyError("/source_0a86f7aab9f453bd07b57708", '[ai-town] 正式 AI 小镇会话不存在')
    if (assertCommitAuthority) await Dexie.Promise.resolve(assertCommitAuthority(session, transaction))
    const events = await readSessionEvents(session)
    const prior = events.find(event => event.commandId === commandId)
    const state = replayProductRuntimeEvents(parseProductRuntimeState(session.initialStateJson), events)
    if (!state.town) throw new SfProjectCopyError("/source_4dba4988c792616040a7e327", '[ai-town] 会话缺少冻结小镇状态')
    if (prior) {
      const baseState = replayProductRuntimeEvents(
        parseProductRuntimeState(session.initialStateJson),
        events.filter(event => event.sequence <= input.baseSequence),
      )
      if (!baseState.town) throw new SfProjectCopyError("/source_252cb086d9e62bb9428553a9", '[ai-town] 幂等命令缺少冻结小镇状态')
      const expectedPayload = {
        ...input.buildPayload(baseState.town, prior.sequence, events.filter(event => event.sequence <= input.baseSequence), baseState),
        commandId,
        baseSequence: input.baseSequence,
        baseStateHash,
      }
      if (prior.type !== input.type
        || prior.baseSequence !== input.baseSequence
        || prior.baseStateHash !== baseStateHash
        || stableJson(parseEventPayload(prior)) !== stableJson(expectedPayload)) {
        throw new SfProjectCopyError("/source_27e589d4a59ab54bba3e2a0d", '[ai-town] commandId 已被不同命令使用')
      }
      return prior
    }
    const payload = {
      ...input.buildPayload(state.town, state.lastSequence + 1, events, state),
      commandId,
      baseSequence: input.baseSequence,
      baseStateHash,
    }
    if (session.status !== 'active') throw new SfProjectCopyError("/source_88820917a148362953d227cd", '[ai-town] 只有 active 会话可以提交命令')
    if (state.lastSequence !== input.baseSequence || previewState.lastSequence !== state.lastSequence || previewStateHash !== baseStateHash) {
      throw new SfProjectCopyError("/source_17962c2fb3f4e4d0d59d1062", '[ai-town] 状态已变化，请刷新后重试')
    }
    const event: ProductRuntimeEvent = {
      projectId: session.projectId,
      worldGroupId: session.worldGroupId ?? null,
      sessionId: input.sessionId,
      sequence: state.lastSequence + 1,
      type: input.type,
      actorKey: input.actorKey ?? null,
      targetKey: input.targetKey ?? null,
      commandId,
      baseSequence: input.baseSequence,
      baseStateHash,
      payloadJson: JSON.stringify(payload),
      createdAt: Date.now(),
    }
    applyProductRuntimeEvent(state, event)
    event.id = await eventsTable.add(event)
    if (await sessions.update(input.sessionId, {
      updatedAt: event.createdAt,
    }) !== 1) throw new SfProjectCopyError('/source_5786f8c9a290787c491c1826', '[ai-town] 原存档未保存命令')
    if (assertCommitAuthority) await Dexie.Promise.resolve(assertCommitAuthority(session, transaction))
    return event
  })
}

function publicDigest(state: AiTownRuntimeStateV1, day = state.day) {
  return {
    day,
    publicSummary: state.latestPublicEvents.slice(-6),
    publicKnowledgeChanges: Object.values(state.knowledge)
      .filter(fact => fact.visibility === 'public')
      .slice(-4)
      .map(fact => fact.statement),
    observableRelationshipChanges: Object.values(state.relationships)
      .filter(relationship => relationship.evidenceSequences.length > 0)
      .slice(-4)
      .map(relationship => `${relationship.fromResidentKey} 对 ${relationship.toResidentKey} 的关系留下了新的可观察变化。`),
    tomorrowHints: state.content.lifeThreads
      .filter(thread => state.lifeThreads[thread.key]?.stage === 'active')
      .slice(0, 3)
      .map(thread => thread.title),
  }
}

export async function moveAiTownPlayerV1(
  input: ProductRuntimeCommandEnvelopeV1 & { locationKey: string },
  assertCommitAuthority?: AiTownCommitAuthorityV1,
): Promise<ProductRuntimeEvent> {
  const locationKey = input.locationKey.trim()
  return appendAiTownCommand({
    ...input,
    type: 'town.player.moved',
    actorKey: 'player',
    targetKey: locationKey,
    buildPayload: state => {
      const location = state.content.map.locations.find(item => item.key === locationKey)
      if (!location) throw new SfProjectCopyError("/source_640fc44d822e8f7622e01442", '[ai-town] 目标地点不存在')
      if (locationKey === state.player.locationKey) throw new SfProjectCopyError("/source_9148bdcfff03ce508b2821c7", '[ai-town] 玩家已经在目标地点')
      if (!location.openSlots.includes(state.slot)) throw new SfProjectCopyError("/source_edcfba3721bd02631022b76a", '[ai-town] 目标地点当前未开放')
      if (!isAiTownLocationReachableV1(state.content, state.player.locationKey, locationKey)) throw new SfProjectCopyError("/source_52802f9d33170775400d22e8", '[ai-town] 目标地点当前不可达')
      const residentsAtTarget = Object.values(state.residents).filter(resident => resident.residencyStatus === 'resident' && resident.locationKey === locationKey).length
      if (residentsAtTarget + 1 > location.capacity) throw new SfProjectCopyError("/source_64801544f93b97d31fb3cf6a", '[ai-town] 目标地点容量已满')
      return { locationKey, summary: `你来到${location.title}。` }
    },
  }, assertCommitAuthority)
}

const ACTION_COSTS: Record<AiTownPlayerActionKindV1, number> = {
  talk: 4,
  help: 8,
  work: 12,
  gift: 3,
  cook: 10,
  care: 8,
  observe: 1,
}

export async function performAiTownActionV1(
  input: ProductRuntimeCommandEnvelopeV1 & {
    kind: AiTownPlayerActionKindV1
    targetResidentKey?: string | null
    note?: string
  },
  assertCommitAuthority?: AiTownCommitAuthorityV1,
): Promise<ProductRuntimeEvent> {
  return appendAiTownCommand({
    ...input,
    type: 'town.action.performed',
    actorKey: 'player',
    targetKey: input.targetResidentKey ?? null,
    buildPayload: state => {
      if (!Object.prototype.hasOwnProperty.call(ACTION_COSTS, input.kind)) throw new SfProjectCopyError("/source_89f666a84e808f369f8f8b59", '[ai-town] 行动类型无效')
      if (state.actionsRemaining < 1) throw new SfProjectCopyError("/source_8311d0ad334d4ab080181d64", '[ai-town] 今天的主动行动次数已用完')
      const target = input.targetResidentKey ? state.residents[input.targetResidentKey] : null
      if (input.targetResidentKey && !target) throw new SfProjectCopyError("/source_c1f23339d87ffa1e6ae487ec", '[ai-town] 行动目标居民不存在')
      if (target && target.residencyStatus !== 'resident') throw new SfProjectCopyError("/source_ac4284bdaccdfe95f1c8f85b", '[ai-town] 行动目标已不在小镇生活')
      if (target && target.locationKey !== state.player.locationKey) throw new SfProjectCopyError("/source_e0b3325ae1ec8a0616b5062e", '[ai-town] 行动目标不在当前地点')
      const cost = ACTION_COSTS[input.kind]
      if (state.player.energy < cost) throw new SfProjectCopyError("/source_c788de7f8dc929aafcdf0f67", '[ai-town] 精力不足')
      const resourceChanges: Array<{ resourceKey: string; delta: number }> = []
      let moneyDelta = 0
      const resourceAt = (index: number) => state.content.economy.resources[index] ?? state.content.economy.resources[0]
      const changeResource = (index: number, delta: number, required: boolean) => {
        const definition = resourceAt(index)
        const current = state.player.resources[definition.key]
        if (required && current + delta < 0) throw ((sfErrorP04) => new SfProjectCopyError("/source_1335b0bd7e3b94246bd6520a", `[ai-town] ${sfErrorP04}不足`, {p0: sfErrorP04}))(`${(definition.title)}`)
        const boundedDelta = Math.max(-current, Math.min(delta, definition.maximum - current))
        if (boundedDelta) resourceChanges.push({ resourceKey: definition.key, delta: boundedDelta })
      }
      if (input.kind === 'observe') changeResource(0, 1, false)
      if (input.kind === 'help') changeResource(2, 1, false)
      if (input.kind === 'work') { changeResource(0, -1, true); moneyDelta = 12 }
      if (input.kind === 'gift') {
        if (state.player.money < 10) throw new SfProjectCopyError("/source_be992168ec0a8a923ee55837", '[ai-town] 金钱不足，无法准备礼物')
        moneyDelta = -10
      }
      if (input.kind === 'cook') changeResource(1, -1, true)
      if (input.kind === 'care') changeResource(2, -1, true)
      const residentDefinition = target ? state.content.residents.find(resident => resident.residentKey === target.residentKey) : null
      const location = state.content.map.locations.find(item => item.key === state.player.locationKey)!
      const actionLabel: Record<AiTownPlayerActionKindV1, string> = {
        talk: `和${residentDefinition?.name ?? '在场居民'}聊了一会儿`,
        help: `帮助${residentDefinition?.name ?? '共同体'}处理眼前的事情`,
        work: `为“${state.sharedProject.title}”共同劳动`,
        gift: `向${residentDefinition?.name ?? '在场居民'}送出一份心意`,
        cook: '为在场的人准备了一顿简单的饭',
        care: '照料了这里需要被留意的人和事',
        observe: `安静观察${location.title}正在发生的生活`,
      }
      const summary = `${actionLabel[input.kind]}。${input.note?.trim() ? ` ${input.note.trim().slice(0, 500)}` : ''}`
      const relationship = target
        ? Object.values(state.relationships).find(edge => edge.fromResidentKey === target.residentKey && edge.toResidentKey === 'player')
        : null
      const nextSlot = nextAiTownSlotV1(state.slot)
      const digest = nextSlot === 'morning' ? publicDigest(state) : null
      if (digest && !digest.publicSummary.includes(summary)) {
        digest.publicSummary = [...digest.publicSummary.slice(-5), summary]
      }
      return {
        kind: input.kind,
        targetResidentKey: target?.residentKey ?? null,
        summary,
        energyCost: cost,
        moneyDelta,
        resourceChanges,
        projectProgress: input.kind === 'work' ? 8 : input.kind === 'help' || input.kind === 'care' ? 3 : 0,
        relationshipKey: relationship?.key ?? null,
        trustDelta: relationship ? (input.kind === 'talk' || input.kind === 'help' || input.kind === 'care' ? 2 : 1) : 0,
        intimacyDelta: relationship ? (input.kind === 'gift' || input.kind === 'cook' ? 2 : 1) : 0,
        warinessDelta: relationship ? -1 : 0,
        nextSlot,
        ...(digest ? { digest } : {}),
      }
    },
  }, assertCommitAuthority)
}

export async function advanceAiTownTimeV1(
  input: ProductRuntimeCommandEnvelopeV1,
  assertCommitAuthority?: AiTownCommitAuthorityV1,
): Promise<ProductRuntimeEvent> {
  return appendAiTownCommand({
    ...input,
    type: 'town.time.advanced',
    actorKey: 'player',
    buildPayload: state => {
      const toSlot = nextAiTownSlotV1(state.slot)
      return {
        fromSlot: state.slot,
        toSlot,
        reason: '玩家选择等待或休息',
        ...(toSlot === 'morning' ? { digest: publicDigest(state) } : {}),
      }
    },
  }, assertCommitAuthority)
}

export async function resolveAiTownEventSeedV1(
  input: ProductRuntimeCommandEnvelopeV1 & { seedKey: string; summary?: string },
  assertCommitAuthority?: AiTownCommitAuthorityV1,
): Promise<ProductRuntimeEvent> {
  const seedKey = input.seedKey.trim()
  return appendAiTownCommand({
    ...input,
    type: 'town.event.resolved',
    targetKey: seedKey,
    buildPayload: state => {
      const availability = availableAiTownEventSeedsV1(state.content, state).find(item => item.seed.key === seedKey)
      if (!availability) throw new SfProjectCopyError("/source_c25b34632dd1c007e5578df4", '[ai-town] 事件 seed 不存在')
      if (!availability.available) throw ((sfErrorP03) => new SfProjectCopyError("/source_0cbda420fb0afe84e5220f70", `[ai-town] ${sfErrorP03}`, {p0: sfErrorP03}))(availability.reason ?? new ProjectCopyText('/source_9aa46eb4d313ea1c2d366606', '事件当前不可用'))
      const authoredSummary = input.summary?.trim()
      return {
        seedKey,
        intensity: availability.seed.intensity,
        participants: availability.participantKeys,
        summary: authoredSummary ? authoredSummary.slice(0, 4_000) : `${availability.seed.title}：${availability.seed.summary}`,
      }
    },
  }, assertCommitAuthority)
}

export async function recordAiTownConversationV1(
  input: ProductRuntimeCommandEnvelopeV1 & {
    residentKey: string
    participantKey: string
    sourceSequences: number[]
  },
  assertCommitAuthority?: AiTownCommitAuthorityV1,
): Promise<ProductRuntimeEvent> {
  const residentKey = input.residentKey.trim()
  const participantKey = input.participantKey.trim()
  const sourceSequences = input.sourceSequences.map(value => value)
  return appendAiTownCommand({
    ...input,
    type: 'town.conversation.integrated',
    actorKey: residentKey,
    targetKey: 'player',
    buildPayload: (state, sequence, events, runtimeState) => {
      const residentDefinition = state.content.residents.find(resident => resident.residentKey === residentKey)
      const resident = state.residents[residentKey]
      const interaction = runtimeState.interaction
      const expectedParticipant = residentDefinition == null ? null : interaction?.profiles.find(profile => (
        profile.characterKey === residentDefinition.sourceCharacterResourceKey
      ))?.participantKey
      if (!residentDefinition || !resident || resident.residencyStatus !== 'resident' || resident.locationKey !== state.player.locationKey) {
        throw new SfProjectCopyError("/source_e877fc7125a1d51f3ab2b29a", '[ai-town] 只能整合当前地点居民的对话')
      }
      if (!participantKey || expectedParticipant !== participantKey
        || !interaction?.activeScene?.activeParticipantKeys.includes(participantKey)) {
        throw new SfProjectCopyError("/source_c91b148c3aee3c5d8b3c0249", '[ai-town] 对话参与者与冻结居民映射不一致')
      }
      if (sourceSequences.length < 1 || sourceSequences.length > 2
        || new Set(sourceSequences).size !== sourceSequences.length
        || sourceSequences.some(value => !Number.isInteger(value) || value < 1 || value > runtimeState.lastSequence)) {
        throw new SfProjectCopyError("/source_446c3b132812eaebf171ea99", '[ai-town] 对话证据序号无效')
      }
      const sourceEvents = sourceSequences.map(sourceSequence => events.find(event => event.sequence === sourceSequence))
      if (sourceEvents.some(event => !event)) throw new SfProjectCopyError("/source_f9e89428df6b8b2067c85975", '[ai-town] 对话证据事件不存在')
      if (events.some(event => {
        if (event.type !== 'town.conversation.integrated') return false
        const payload = parseEventPayload(event)
        return payload.residentKey === residentKey && Array.isArray(payload.sourceSequences) && payload.sourceSequences[0] === sourceSequences[0]
      })) throw new SfProjectCopyError('/source_6498bc01a02a63c0e55e13ff', '[ai-town] 此玩家消息已整合进该居民的对话记忆')
      const playerMessage = interaction.messages.find(message => message.eventSequence === sourceSequences[0])
      if (!playerMessage || playerMessage.role !== 'player'
        || (playerMessage.audienceKeys != null && !playerMessage.audienceKeys.includes(participantKey))
        || sourceEvents[0]?.type !== 'interaction.player.message.committed') {
        throw new SfProjectCopyError("/source_d9bd68c827b006c0609fcdfd", '[ai-town] 对话证据必须从对该居民可见的玩家消息开始')
      }
      const reply = sourceSequences.length === 2
        ? interaction.messages.find(message => message.eventSequence === sourceSequences[1])
        : null
      if (sourceSequences.length === 2 && (!reply || reply.role !== 'character'
        || reply.speakerKey !== participantKey || reply.replyToSequence !== playerMessage.eventSequence
        || reply.supersededBySequence != null || sourceEvents[1]?.type !== 'interaction.character.reply.committed')) {
        throw new SfProjectCopyError("/source_fa0387852272ae99b8b93f0b", '[ai-town] 角色回复与本次对话证据不匹配')
      }
      const relationship = Object.values(state.relationships)
        .find(edge => edge.fromResidentKey === residentKey && edge.toResidentKey === 'player')
      if (!relationship) throw new SfProjectCopyError("/source_fe46bc80ae76919ef4b8defe", '[ai-town] 居民与玩家的关系边缺失')
      const firstMeaningfulContactToday = resident.lastSpokeDay !== state.day
      const compact = (value: string) => value.replace(/\s+/g, ' ').trim().slice(0, 500)
      const summary = reply
        ? `你对${residentDefinition.name}说“${compact(playerMessage.text)}”；对方回应“${compact(reply.text)}”。`
        : `你对${residentDefinition.name}说“${compact(playerMessage.text)}”，这句话被对方记住了。`
      return {
        residentKey,
        memoryKey: `town.memory.conversation.${sequence}`,
        summary,
        sourceSequences,
        relationshipKey: relationship.key,
        trustDelta: firstMeaningfulContactToday ? 1 : 0,
        intimacyDelta: firstMeaningfulContactToday && reply ? 1 : 0,
        salience: reply ? 60 : 45,
      }
    },
  }, assertCommitAuthority)
}

export async function runAiTownOfflineBatchV1(
  input: ProductRuntimeCommandEnvelopeV1 & { days: number },
  assertCommitAuthority?: AiTownCommitAuthorityV1,
): Promise<ProductRuntimeEvent> {
  return appendAiTownCommand({
    ...input,
    type: 'town.offline-batch.completed',
    buildPayload: state => {
      if (!state.content.offline.enabled) throw new SfProjectCopyError("/source_936e2c8dd0de5575febf6301", '[ai-town] 当前小镇未启用离线演化')
      if (!Number.isInteger(input.days) || input.days < 1 || input.days > state.content.offline.maximumDays) {
        throw ((sfErrorP02) => new SfProjectCopyError("/source_c071d3bed4e25e77706e034d", `[ai-town] 离线批次只能推进 1..${sfErrorP02} 个游戏日`, {p0: sfErrorP02}))(`${(state.content.offline.maximumDays)}`)
      }
      const digests = Array.from({ length: input.days }, (_, index) => {
        const simulatedDay = state.day + index
        const eligible = state.content.eventSeeds.filter(seed => seed.minimumDay <= simulatedDay)
        const seed = eligible[simulatedDay % Math.max(1, eligible.length)]
        return {
          day: simulatedDay,
          publicSummary: seed ? [`${seed.title}：${seed.summary}`] : ['居民按各自日程度过了平稳的一天。'],
          publicKnowledgeChanges: [],
          observableRelationshipChanges: [],
          tomorrowHints: state.content.lifeThreads.filter(thread => state.lifeThreads[thread.key]?.stage === 'active').slice(0, 2).map(thread => thread.title),
        }
      })
      return { days: input.days, digests, maximumModelCalls: 0, degraded: true, reason: '确定性离线演化；未授权重大变化不会生效' }
    },
  }, assertCommitAuthority)
}

export async function resolveAiTownMajorChangeV1(
  input: ProductRuntimeCommandEnvelopeV1 & { candidateKey: string; resolution: 'accepted' | 'rejected' },
  assertCommitAuthority?: AiTownCommitAuthorityV1,
): Promise<ProductRuntimeEvent> {
  const candidateKey = input.candidateKey.trim()
  return appendAiTownCommand({
    ...input,
    type: input.resolution === 'accepted' ? 'town.major-change.accepted' : 'town.major-change.rejected',
    targetKey: candidateKey,
    buildPayload: () => ({ candidateKey }),
  }, assertCommitAuthority)
}

export async function proposeAiTownMajorChangeV1(
  input: ProductRuntimeCommandEnvelopeV1 & {
    candidateKey: string
    kind: AiTownMajorChangeKindV1
    title: string
    summary: string
    residentKeys: string[]
  },
  assertCommitAuthority?: AiTownCommitAuthorityV1,
): Promise<ProductRuntimeEvent> {
  const candidateKey = input.candidateKey.trim()
  return appendAiTownCommand({
    ...input,
    type: 'town.major-change.proposed',
    actorKey: 'town-director',
    targetKey: candidateKey,
    buildPayload: (state, sequence) => {
      const eligibility = aiTownMajorChangeEligibilityV1(state)
      if (!eligibility.eligible) throw ((sfErrorP0) => new SfProjectCopyError("/source_0cbda420fb0afe84e5220f70", `[ai-town] ${sfErrorP0}`, {p0: sfErrorP0}))(`${(eligibility.reason)}`)
      if (!state.content.safety.majorChangeKinds.includes(input.kind)) throw new SfProjectCopyError("/source_a47f15bad49a8fe78b287d3a", '[ai-town] 重大变化类型未获 Brief 授权')
      const residentKeys = [...new Set(input.residentKeys.map(key => key.trim()).filter(Boolean))].sort()
      if (residentKeys.length > 8 || residentKeys.some(key => !state.residents[key])) throw new SfProjectCopyError("/source_05ff465ef88b3ce0df0f0592", '[ai-town] 重大变化居民范围无效')
      if ((input.kind === 'permanent-departure' || input.kind === 'death-or-permanent-incapacity')
        && (!residentKeys.length || residentKeys.some(key => state.residents[key].residencyStatus !== 'resident'))) throw new SfProjectCopyError("/source_564546af43d4bff889df296b", '[ai-town] 居民离场类变化必须指向当前居民')
      if (state.pendingMajorChanges.some(candidate => candidate.candidateKey === candidateKey)) throw new SfProjectCopyError("/source_9587fff41bc5a9e61e4add21", '[ai-town] 重大变化候选重复')
      if (!candidateKey || !input.title.trim() || !input.summary.trim()) throw new SfProjectCopyError("/source_bea3cc1e499e4dacd96fe567", '[ai-town] 重大变化候选内容无效')
      return {
        candidateKey,
        kind: input.kind,
        title: input.title.trim().slice(0, 200),
        summary: input.summary.trim().slice(0, 4_000),
        residentKeys,
        evidenceSequence: sequence,
        requiresAuthorConfirmation: true,
      }
    },
  }, assertCommitAuthority)
}
