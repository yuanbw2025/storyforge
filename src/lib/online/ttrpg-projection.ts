import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { TtrpgViewerProjectionV1 } from '../ttrpg/viewer-projection'
import type { OnlineDiceCommitmentSeriesV1 } from './verifiable-dice'

export interface OnlineTtrpgRoomChatEntryV1 {
  sequence: number
  memberId: string
  displayName: string
  role: 'gm' | 'player' | 'spectator'
  actorKey: string | null
  text: string
}

export interface OnlineTtrpgRoomProjectionV1 {
  schema: 'storyforge.online-ttrpg-projection'
  version: 1
  roomSequence: number
  campaign: TtrpgViewerProjectionV1
  recentChat: OnlineTtrpgRoomChatEntryV1[]
  diceCommitments: OnlineDiceCommitmentSeriesV1
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_ce1341b351a78fe8eef2458e", `[online-ttrpg-projection] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, fields: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value)
  if (actual.length !== fields.length || actual.some(field => !fields.includes(field))) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_facb6b2f1c12a4570b2d1344",`${sfDetailP02} 字段不符合闭集协议`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}

function boundedString(value: unknown, label: string | SfProjectCopyFragment, maximum: number, allowNull = false): string | null {
  if (allowNull && value == null) return null
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}

/**
 * Browser trust boundary for the domain projection returned by a room server.
 * It validates identity, role/privacy invariants and bounded collection sizes
 * before any service-provided string reaches the React tree.
 */
export function parseOnlineTtrpgRoomProjectionV1(value: unknown): OnlineTtrpgRoomProjectionV1 {
  const encoded = JSON.stringify(value)
  if (encoded === undefined || encoded.length > 2_000_000) fail(new SfProjectCopyText("/source_2dd3d39b2d40efc148ceb7eb",'投影超过 2MB'))
  const row = record(value, new SfProjectCopyText("/source_caabf3ff858f63a3f469cc0e",'投影'))
  exact(row, ['schema', 'version', 'roomSequence', 'campaign', 'recentChat', 'diceCommitments'], new SfProjectCopyText("/source_caabf3ff858f63a3f469cc0e",'投影'))
  if (row.schema !== 'storyforge.online-ttrpg-projection' || row.version !== 1
    || !Number.isInteger(row.roomSequence) || Number(row.roomSequence) < 0) fail(new SfProjectCopyText("/source_cf0afd3872f382a72a0e0e5d",'投影 schema/version/sequence 无效'))

  const campaign = record(row.campaign, 'campaign')
  if (campaign.schema !== 'storyforge.ttrpg-viewer-projection' || campaign.version !== 1
    || !['gm', 'player', 'spectator'].includes(String(campaign.role))
    || !Array.isArray(campaign.actors) || campaign.actors.length > 100
    || !Array.isArray(campaign.scenes) || campaign.scenes.length > 2_000
    || !Array.isArray(campaign.visibleClues) || campaign.visibleClues.length > 2_000
    || !Array.isArray(campaign.inventory) || campaign.inventory.length > 10_000
    || !Array.isArray(campaign.availableActions) || campaign.availableActions.length > 200
    || !Array.isArray(campaign.recentActions) || campaign.recentActions.length > 50
    || (campaign.recentIntentReceipts != null
      && (!Array.isArray(campaign.recentIntentReceipts)
        || campaign.recentIntentReceipts.length > 50))
    || (campaign.humanResponses != null
      && (!Array.isArray(campaign.humanResponses)
        || campaign.humanResponses.length > 100))
    || (campaign.pendingHumanResponses != null
      && (!Array.isArray(campaign.pendingHumanResponses)
        || campaign.pendingHumanResponses.length > 100))
    || !Array.isArray(campaign.recentRests) || campaign.recentRests.length > 50
    || !Array.isArray(campaign.recentNarrations) || campaign.recentNarrations.length > 50
    || !Array.isArray(campaign.effectReceipts) || campaign.effectReceipts.length > 50
    || (campaign.pendingEffectChoices != null
      && (!Array.isArray(campaign.pendingEffectChoices)
        || campaign.pendingEffectChoices.length > 10_000))
    || !Array.isArray(campaign.visibleHandouts) || campaign.visibleHandouts.length > 500
    || !Array.isArray(campaign.quests) || campaign.quests.length > 500
    || !Array.isArray(campaign.ruleReference) || campaign.ruleReference.length > 1_000) {
    fail(new SfProjectCopyText("/source_8a5843de7387d1695ce82c94",'campaign 基础结构无效'))
  }
  const actorKey = boundedString(campaign.actorKey, 'campaign.actorKey', 200, true)
  if (campaign.gmController != null && !['human', 'ai', 'hybrid'].includes(String(campaign.gmController))) {
    fail(new SfProjectCopyText("/source_c505157c7b442cb0ac88a93d",'campaign.gmController 无效'))
  }
  if (campaign.role === 'player' && !actorKey) fail(new SfProjectCopyText("/source_aa8d06fc0b3b837d083cc236",'玩家投影缺少角色绑定'))
  if (campaign.role !== 'player' && actorKey != null) fail(new SfProjectCopyText("/source_2f5f171170b0d4962ca0ef98",'非玩家投影不得继承角色私密视图'))
  if (campaign.role !== 'gm' && campaign.gmControls != null) fail(new SfProjectCopyText("/source_00e1ceac05e8f00021c010aa",'非 GM 投影包含主持控制'))
  const humanResponses = Array.isArray(campaign.humanResponses) ? campaign.humanResponses : []
  for (const responseValue of humanResponses) {
    const response = record(responseValue, new SfProjectCopyText("/source_1313432fce405ee6957f9310",'human response'))
    exact(response, [
      'responseKey', 'eventSequence', 'actionSequence', 'actorKey',
      'kind', 'text', 'audience',
    ], new SfProjectCopyText("/source_1313432fce405ee6957f9310",'human response'))
    const responseActorKey = boundedString(response.actorKey, new SfProjectCopyText("/source_1ac5558a378ef2d0ac8bc545",'human response.actorKey'), 200)!
    boundedString(response.responseKey, new SfProjectCopyText("/source_9af92d6b306b32a1c047cc19",'human response.responseKey'), 200)
    boundedString(response.text, new SfProjectCopyText("/source_bbb133ccaf1ac78f4bf128c2",'human response.text'), 10_000)
    if (!Number.isInteger(response.eventSequence) || Number(response.eventSequence) < 1
      || !Number.isInteger(response.actionSequence) || Number(response.actionSequence) < 1
      || !['speak', 'act-narratively', 'decline'].includes(String(response.kind))
      || !['party', 'gm-only'].includes(String(response.audience))) {
      fail(new SfProjectCopyText("/source_2aaa121fc4c83d0f849ff468",'human response 结构无效'))
    }
    if (response.audience === 'gm-only' && campaign.role !== 'gm'
      && (campaign.role !== 'player' || actorKey !== responseActorKey)) {
      fail(new SfProjectCopyText("/source_b49357e4594b11382f340828",'投影泄露其他角色的 GM 私密回应'))
    }
  }
  const pendingHumanResponses = Array.isArray(campaign.pendingHumanResponses)
    ? campaign.pendingHumanResponses
    : []
  if (campaign.role === 'spectator' && pendingHumanResponses.length) {
    fail(new SfProjectCopyText("/source_418890192b9e48c22a689bd9",'观战投影不得包含真人私密回应窗口'))
  }
  for (const pendingValue of pendingHumanResponses) {
    const pending = record(pendingValue, new SfProjectCopyText("/source_d75b8b8b940b6c5bf9a27bf5",'pending human response'))
    exact(pending, [
      'actionSequence', 'actionReceiptKey', 'sourceActorKey', 'actorKey',
    ], new SfProjectCopyText("/source_d75b8b8b940b6c5bf9a27bf5",'pending human response'))
    const pendingActorKey = boundedString(pending.actorKey, new SfProjectCopyText("/source_49582b3ed8e00020bf796f4f",'pending human response.actorKey'), 200)!
    boundedString(pending.actionReceiptKey, new SfProjectCopyText("/source_fccc550d54dac070f35fddc4",'pending human response.actionReceiptKey'), 200)
    boundedString(pending.sourceActorKey, new SfProjectCopyText("/source_7453ac368b4e979eb0e95f1a",'pending human response.sourceActorKey'), 200)
    if (!Number.isInteger(pending.actionSequence) || Number(pending.actionSequence) < 1) {
      fail(new SfProjectCopyText("/source_2c0102b9a9edf19f58f0b4eb",'pending human response 结构无效'))
    }
    if (campaign.role === 'player' && pendingActorKey !== actorKey) {
      fail(new SfProjectCopyText("/source_be2bbd6e43fec34e472920de",'玩家投影包含其他角色的回应窗口'))
    }
  }
  for (const actorValue of campaign.actors) {
    const actor = record(actorValue, 'actor')
    const projectedActorKey = boundedString(actor.actorKey, 'actor.actorKey', 200)!
    boundedString(actor.name, 'actor.name', 300)
    if (!['player', 'npc'].includes(String(actor.role)) || typeof actor.controlledByViewer !== 'boolean'
      || !Array.isArray(actor.attributes) || !Array.isArray(actor.resources) || !Array.isArray(actor.conditions)) {
      fail(new SfProjectCopyText("/source_4eba013c4acea452ee9bc2f1",'actor 结构无效'))
    }
    if (campaign.role !== 'gm' && actor.privateProfile != null
      && (campaign.role !== 'player' || projectedActorKey !== actorKey)) {
      fail(new SfProjectCopyText("/source_b56e23bb4da0b2ef8781292d",'投影泄露其他角色或 NPC 的私密档案'))
    }
  }
  for (const sceneValue of campaign.scenes) {
    const scene = record(sceneValue, 'scene')
    if (campaign.role !== 'gm' && (scene.gmSecret != null || scene.failureForward != null)) {
      fail(new SfProjectCopyText("/source_f86f78b6190cab6defeb863b",'非 GM 投影包含场景主持信息'))
    }
  }
  for (const clockValue of campaign.clocks as unknown[]) {
    const clock = record(clockValue, 'clock')
    if (!['gm-only', 'party', 'public'].includes(String(clock.visibility))) fail(new SfProjectCopyText("/source_693bc7b54a64b0cdd76f0856",'clock.visibility 无效'))
    if (campaign.role !== 'gm' && clock.visibility === 'gm-only') {
      fail(new SfProjectCopyText("/source_64821b6bc7534e2322735bdd",'非 GM 投影包含 GM 私密时钟'))
    }
  }
  for (const receiptValue of campaign.effectReceipts as unknown[]) {
    const receipt = record(receiptValue, new SfProjectCopyText("/source_7a9640ced87950657de2ee1d",'effect receipt'))
    exact(receipt, [
      'eventSequence', 'planKey', 'degree', 'sourceEventId', 'ruleRef',
      'reason', 'audience', 'transitions',
    ], new SfProjectCopyText("/source_7a9640ced87950657de2ee1d",'effect receipt'))
    if (!Number.isInteger(receipt.eventSequence) || Number(receipt.eventSequence) < 1
      || !Array.isArray(receipt.transitions) || receipt.transitions.length > 100) {
      fail(new SfProjectCopyText("/source_7d1f7ec9f778aa22f0279a25",'effect receipt 结构无效'))
    }
    boundedString(receipt.planKey, new SfProjectCopyText("/source_53817f13db1c69c9467efee1",'effect receipt.planKey'), 200)
    boundedString(receipt.sourceEventId, new SfProjectCopyText("/source_623fc4a8771bd4ae9caf1907",'effect receipt.sourceEventId'), 200)
    boundedString(receipt.ruleRef, new SfProjectCopyText("/source_8230c5d3774bf3cec1c74499",'effect receipt.ruleRef'), 200)
    boundedString(receipt.reason, new SfProjectCopyText("/source_af63957b985aac3fc5307cf0",'effect receipt.reason'), 4_000)
    const audience = boundedString(receipt.audience, new SfProjectCopyText("/source_fd71541095434314dc3837d1",'effect receipt.audience'), 220)!
    if (!['public', 'party', 'gm'].includes(audience) && !audience.startsWith('actor:')) {
      fail(new SfProjectCopyText("/source_9dc1408aa987bc27efbd95b5",'effect receipt.audience 无效'))
    }
    if (campaign.role !== 'gm' && audience === 'gm') {
      fail(new SfProjectCopyText("/source_9eb009b1f7dd44d4ee19c49c",'非 GM 投影包含 GM 私密效果账本'))
    }
    if (campaign.role === 'spectator' && audience.startsWith('actor:')) {
      fail(new SfProjectCopyText("/source_2e83084eeee2b6a237f88f23",'观战投影包含角色私密效果账本'))
    }
    if (campaign.role === 'player' && audience.startsWith('actor:')
      && audience !== `actor:${actorKey}`) {
      fail(new SfProjectCopyText("/source_7e50852feda014b113c52b84",'玩家投影包含其他角色的私密效果账本'))
    }
    for (const transitionValue of receipt.transitions) {
      const transition = record(transitionValue, new SfProjectCopyText("/source_663ad9cc43c813ee9834a7f7",'effect transition'))
      exact(transition, ['effectKey', 'family', 'operation', 'targetRef'], new SfProjectCopyText("/source_663ad9cc43c813ee9834a7f7",'effect transition'))
      boundedString(transition.effectKey, new SfProjectCopyText("/source_895661900d08d2fa70aec0ef",'effect transition.effectKey'), 200)
      boundedString(transition.family, new SfProjectCopyText("/source_b5593ffa9bc2e8161b97f51c",'effect transition.family'), 100)
      boundedString(transition.operation, new SfProjectCopyText("/source_b5d263722d019929bb84a865",'effect transition.operation'), 100)
      boundedString(transition.targetRef, new SfProjectCopyText("/source_2aa6b013df4b591d7ad659f0",'effect transition.targetRef'), 200)
    }
  }
  const pendingEffectChoices = Array.isArray(campaign.pendingEffectChoices)
    ? campaign.pendingEffectChoices
    : []
  if (campaign.role === 'spectator' && pendingEffectChoices.length) {
    fail(new SfProjectCopyText("/source_49b9a82be3f21edadacc9d53",'观战投影不得包含玩家私密后果选择'))
  }
  for (const choiceValue of pendingEffectChoices) {
    const choice = record(choiceValue, new SfProjectCopyText("/source_37648cf3d1a9829d1e16d04c",'pending effect choice'))
    exact(choice, [
      'choiceKey', 'proposedEventSequence', 'actionSequence', 'ownerActorKey',
      'degree', 'reason', 'options',
    ], new SfProjectCopyText("/source_37648cf3d1a9829d1e16d04c",'pending effect choice'))
    const ownerActorKey = boundedString(choice.ownerActorKey, new SfProjectCopyText("/source_b9d00c181ed50095ed985e64",'pending effect choice.ownerActorKey'), 200)!
    boundedString(choice.choiceKey, new SfProjectCopyText("/source_b2d45c926714476084851c25",'pending effect choice.choiceKey'), 200)
    boundedString(choice.degree, new SfProjectCopyText("/source_02114dd5ee17a3ec201641f9",'pending effect choice.degree'), 100)
    boundedString(choice.reason, new SfProjectCopyText("/source_b16f887669be85f67d4e8407",'pending effect choice.reason'), 4_000)
    if (!Number.isInteger(choice.proposedEventSequence) || Number(choice.proposedEventSequence) < 1
      || !Number.isInteger(choice.actionSequence) || Number(choice.actionSequence) < 1
      || Number(choice.actionSequence) >= Number(choice.proposedEventSequence)
      || !Array.isArray(choice.options) || choice.options.length < 2 || choice.options.length > 100) {
      fail(new SfProjectCopyText("/source_ffccf327624288b0a964bc1f",'pending effect choice 结构无效'))
    }
    if (campaign.role === 'player' && ownerActorKey !== actorKey) {
      fail(new SfProjectCopyText("/source_1e11b935db5ee9723b9a40ae",'玩家投影包含其他角色的私密后果选择'))
    }
    for (const optionValue of choice.options) {
      const option = record(optionValue, new SfProjectCopyText("/source_3ec1a33bc8a30b3a76a6bb2b",'pending effect option'))
      exact(option, ['effectKey', 'family', 'operation', 'targetRef', 'detail'], new SfProjectCopyText("/source_3ec1a33bc8a30b3a76a6bb2b",'pending effect option'))
      boundedString(option.effectKey, new SfProjectCopyText("/source_dc6421825fd789298e818481",'pending effect option.effectKey'), 200)
      boundedString(option.family, new SfProjectCopyText("/source_d1e1f8d87913b4138a2dadbd",'pending effect option.family'), 100)
      boundedString(option.operation, new SfProjectCopyText("/source_806b4734476a29c931812168",'pending effect option.operation'), 100)
      boundedString(option.detail, new SfProjectCopyText("/source_0d0c999cd8ec0fb644b2fd25",'pending effect option.detail'), 1_000)
      const targetRef = boundedString(option.targetRef, new SfProjectCopyText("/source_69dddd223d27deef8d2281d6",'pending effect option.targetRef'), 200)!
      if (targetRef !== ownerActorKey) fail(new SfProjectCopyText("/source_a90f1daa207ca46811ba5c72",'后果选择选项目标不是所有者'))
    }
  }
  const turn = record(campaign.turn, 'campaign.turn')
  if (!Number.isInteger(turn.round) || Number(turn.round) < 0 || !Array.isArray(turn.actorKeys)
    || turn.actorKeys.length > 100 || !Array.isArray(turn.initiative) || turn.initiative.length > 100
    || (turn.budget != null && (!record(turn.budget, 'campaign.turn.budget')
      || !['actionsRemaining', 'reactionsRemaining', 'freeActionsRemaining'].every(key => Number.isInteger((turn.budget as Record<string, unknown>)[key]))))) {
    fail(new SfProjectCopyText("/source_7da8a32ea9cab0ac57348cb3",'campaign.turn 无效'))
  }
  const normalizedInventory = campaign.inventory.map(itemValue => {
    const item = record(itemValue, new SfProjectCopyText("/source_9c1f7b1a7044d3cdc89dca7e",'inventory item'))
    boundedString(item.itemInstanceId, 'inventory.itemInstanceId', 200)
    boundedString(item.definitionRef, 'inventory.definitionRef', 200)
    boundedString(item.title, 'inventory.title', 300)
    const allowedEquipSlots = item.allowedEquipSlots == null ? [] : item.allowedEquipSlots
    if (!Number.isInteger(item.quantity) || Number(item.quantity) < 1 || !Array.isArray(item.equippedSlots)
      || !Array.isArray(allowedEquipSlots)
      || allowedEquipSlots.some(slot => typeof slot !== 'string' || !slot)
      || !Array.isArray(item.stateTags) || !['unknown', 'partly-known', 'identified'].includes(String(item.identification))) {
      fail(new SfProjectCopyText("/source_6bfacdfdca2ff1055648f9cd",'inventory item 结构无效'))
    }
    return {
      ...structuredClone(itemValue as Record<string, unknown>),
      attunedToActorRef: boundedString(item.attunedToActorRef, 'inventory.attunedToActorRef', 200, true),
      allowedEquipSlots: structuredClone(allowedEquipSlots) as string[],
      requiresAttunement: item.requiresAttunement === true,
      maximumDurability: item.maximumDurability == null ? null : Number(item.maximumDurability),
      canUse: item.canUse === true,
    }
  })
  const normalizedGmControls = campaign.gmControls == null
    ? null
    : {
        ...(structuredClone(campaign.gmControls) as NonNullable<TtrpgViewerProjectionV1['gmControls']>),
        itemDefinitions: Array.isArray((campaign.gmControls as Record<string, unknown>).itemDefinitions)
          ? structuredClone((campaign.gmControls as Record<string, unknown>).itemDefinitions) as NonNullable<TtrpgViewerProjectionV1['gmControls']>['itemDefinitions']
          : [],
      }
  if (normalizedGmControls && (
    !Array.isArray(normalizedGmControls.openableScenes)
    || !Array.isArray(normalizedGmControls.currentClues)
    || !Array.isArray(normalizedGmControls.endings)
    || normalizedGmControls.itemDefinitions.length > 10_000
    || normalizedGmControls.itemDefinitions.some(item =>
      !item || typeof item.itemKey !== 'string' || !item.itemKey
      || typeof item.title !== 'string' || !item.title
      || !Number.isInteger(item.maximumStack) || item.maximumStack < 1)
  )) fail(new SfProjectCopyText("/source_fc218570a05412a00aa4d615",'campaign.gmControls 无效'))

  if (!Array.isArray(row.recentChat) || row.recentChat.length > 100) fail(new SfProjectCopyText("/source_4e8db0919c42125512722c76",'recentChat 无效'))
  const recentChat = row.recentChat.map(value => {
    const chat = record(value, 'chat')
    exact(chat, ['sequence', 'memberId', 'displayName', 'role', 'actorKey', 'text'], 'chat')
    if (!Number.isInteger(chat.sequence) || Number(chat.sequence) < 1
      || !['gm', 'player', 'spectator'].includes(String(chat.role))) fail(new SfProjectCopyText("/source_30d2dfc227b38acd681b3cf2",'chat 字段无效'))
    return {
      sequence: Number(chat.sequence),
      memberId: boundedString(chat.memberId, 'chat.memberId', 200)!,
      displayName: boundedString(chat.displayName, 'chat.displayName', 100)!,
      role: chat.role as OnlineTtrpgRoomChatEntryV1['role'],
      actorKey: boundedString(chat.actorKey, 'chat.actorKey', 200, true),
      text: boundedString(chat.text, 'chat.text', 4_000)!,
    }
  })
  const commitments = record(row.diceCommitments, 'diceCommitments')
  exact(commitments, ['schema', 'version', 'algorithm', 'roomId', 'releaseHash', 'commitments', 'rootHash'], 'diceCommitments')
  if (commitments.schema !== 'storyforge.online-dice-commitments' || commitments.version !== 1
    || commitments.algorithm !== 'sha256-sequential-seed-v1'
    || !Array.isArray(commitments.commitments) || commitments.commitments.length > 100_000
    || commitments.commitments.some(item => typeof item !== 'string' || !/^[a-f0-9]{64}$/.test(item))
    || typeof commitments.releaseHash !== 'string' || !/^[a-f0-9]{64}$/.test(commitments.releaseHash)
    || typeof commitments.rootHash !== 'string' || !/^[a-f0-9]{64}$/.test(commitments.rootHash)) {
    fail(new SfProjectCopyText("/source_aa3a741a369860bc1d9c9e74",'骰子承诺结构无效'))
  }
  boundedString(commitments.roomId, 'diceCommitments.roomId', 200)

  return {
    schema: 'storyforge.online-ttrpg-projection', version: 1,
    roomSequence: Number(row.roomSequence),
    campaign: {
      ...(structuredClone(row.campaign) as TtrpgViewerProjectionV1),
      recentIntentReceipts: Array.isArray(campaign.recentIntentReceipts)
        ? structuredClone(campaign.recentIntentReceipts) as TtrpgViewerProjectionV1['recentIntentReceipts']
        : [],
      humanResponses: structuredClone(humanResponses) as TtrpgViewerProjectionV1['humanResponses'],
      pendingHumanResponses: structuredClone(pendingHumanResponses) as TtrpgViewerProjectionV1['pendingHumanResponses'],
      pendingEffectChoices: structuredClone(pendingEffectChoices) as TtrpgViewerProjectionV1['pendingEffectChoices'],
      inventory: normalizedInventory as TtrpgViewerProjectionV1['inventory'],
      gmControls: normalizedGmControls,
    },
    recentChat,
    diceCommitments: structuredClone(row.diceCommitments) as OnlineDiceCommitmentSeriesV1,
  }
}
