import { renderFeedbackPresentation } from './feedback-presentation'
import type { LangCode } from "../../i18n/catalog"
import { formatProjectCopyText as sfNotificationText } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  ProductRuntimeEvent,
  TextOpenWorldDirectorSettlementAuthorizationV1,
  TextOpenWorldEffectDefinitionV1,
  TextOpenWorldEffectsAppliedEventPayloadV1,
  TextOpenWorldFeedbackReceiptV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldQuestStatusV1,
  TextOpenWorldRulesetStampV1,
  TextOpenWorldSessionProjectionV1,
} from '../types'
import { parseTextOpenWorldCommandEventPayloadV1 } from './command-contract'
import {
  parseTextOpenWorldEffectsAppliedEventPayloadV1,
  parseTextOpenWorldRandomResolvedEventPayloadV1,
} from './event-contract'
import { parseTextOpenWorldModulesV1 } from './modules'
import { parseTextOpenWorldSessionProjectionV1 } from './session-projection'

const DEFAULT_NOTIFICATION_LIMIT = 40
const MAXIMUM_NOTIFICATION_LIMIT = 100
const MAXIMUM_DETAIL_COUNT = 3
const MAXIMUM_HEADLINE_LENGTH = 160
const MAXIMUM_DETAIL_LENGTH = 500

const DISCLOSED_QUEST_STATUSES = new Set<TextOpenWorldQuestStatusV1>([
  'revealed', 'accepted', 'active', 'suspended', 'completed', 'failed',
  'expired', 'abandoned', 'withdrawn',
])

interface PlayerDisclosureScope {
  actorKeys: Set<string>
  factionKeys: Set<string>
  locationKeys: Set<string>
  regionKeys: Set<string>
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_c0d3106554bb7ec3f3acafa1", `[text-open-world-player-notifications] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function eventPayload(event: ProductRuntimeEvent): unknown {
  try { return JSON.parse(event.payloadJson) } catch { fail(((sfDetailP0)=>new SfProjectCopyText("/source_e5a9a04f450afe52a8ed269a",`事件${sfDetailP0}不是合法JSON`,{p0:sfDetailP0}))(sfCopyParameter(event.sequence))) }
}
function equal(left: unknown, right: unknown): boolean {
  return canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)
}
function boundedText(value: string, maximum: number): string {
  const normalized = value.trim().normalize('NFC')
  return normalized.length <= maximum ? normalized : `${normalized.slice(0, Math.max(1, maximum - 1))}…`
}
function uniqueDetails(values: Array<string | null>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value?.trim())))]
    .slice(0, MAXIMUM_DETAIL_COUNT)
    .map(value => boundedText(value, MAXIMUM_DETAIL_LENGTH))
}

function playerDisclosureScope(
  projection: TextOpenWorldSessionProjectionV1,
  modules: TextOpenWorldParsedModulesV1,
): PlayerDisclosureScope {
  const actorKeys = new Set(modules.actors.actors.filter(actor => {
    const actorState = projection.state.actors[actor.key]
    return actorState?.alive && actorState.present && actorState.locationKey === projection.state.map.currentLocationKey
  }).map(actor => actor.key))
  const factionKeys = new Set<string>()
  Object.values(projection.state.quests.instancesByKey).forEach(instance => {
    if (!DISCLOSED_QUEST_STATUSES.has(instance.status) || instance.offeredAtWorldMinute == null) return
    const quest = modules.quests.quests.find(candidate => candidate.key === instance.definitionKey)
    if (quest?.ownerKind === 'actor' && quest.ownerKey) actorKeys.add(quest.ownerKey)
    if (quest?.ownerKind === 'faction' && quest.ownerKey) factionKeys.add(quest.ownerKey)
  })
  actorKeys.forEach(actorKey => {
    const factionKey = modules.actors.actors.find(actor => actor.key === actorKey)?.factionKey
    if (factionKey) factionKeys.add(factionKey)
  })
  const regionKeys = new Set(modules.world.regions.filter(region => (
    (projection.state.map.regionKnowledgeByKey[region.key] ?? 'unknown') !== 'unknown'
      || region.knowledgePolicy === 'always-visible'
  )).map(region => region.key))
  const locationKeys = new Set(modules.world.locations.filter(location => (
    regionKeys.has(location.regionKey)
      && (projection.state.map.locationKnowledgeByKey[location.key] ?? 'unknown') !== 'unknown'
  )).map(location => location.key))
  return { actorKeys, factionKeys, locationKeys, regionKeys }
}

export type TextOpenWorldPlayerNotificationCategoryV1 =
  | 'player' | 'inventory' | 'quest' | 'world' | 'relationship' | 'combat' | 'achievement' | 'random-event'

export interface TextOpenWorldPlayerNotificationV1 {
  /** Stable for replay and UI de-duplication; it contains no content key. */
  id: string
  sessionId: number
  effectsEventSequence: number
  /** Player actions already have the scene receipt live region; system changes do not. */
  origin: 'player' | 'system'
  category: TextOpenWorldPlayerNotificationCategoryV1
  priority: 'normal' | 'important' | 'critical'
  headline: string
  details: string[]
  worldMinute: number | null
  /** Current v2 Director events are instantaneous and can only be reported as resolved. */
  randomEventStatus: 'resolved' | null
}

interface PendingCommand {
  commandId: string
  sequence: number
  actorKey: string
  actionLabel: string
  ruleset: TextOpenWorldRulesetStampV1 | null
  randomEventSequences: number[]
}

interface TerminalEvidence {
  event: ProductRuntimeEvent
  payload: TextOpenWorldEffectsAppliedEventPayloadV1
  actionLabel: string
  origin: 'player' | 'system'
}

function assertEventIndex(
  event: ProductRuntimeEvent,
  expectedSequence: number,
  sessionId: number,
): void {
  if (!Number.isSafeInteger(event.sequence) || event.sequence !== expectedSequence) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_5b230811522735a2d86d0f19",`事件序号不连续:${sfDetailP02}->${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(expectedSequence),sfCopyParameter(String(event.sequence))))
  }
  if (event.sessionId !== sessionId) fail(((sfDetailP03)=>new SfProjectCopyText("/source_d2062e1e2a626ed02b966c99",`事件流混入其他Session:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(event.sessionId)))
  if (typeof event.payloadJson !== 'string') fail(((sfDetailP04)=>new SfProjectCopyText("/source_54fc05ae4635488acc794ed2",`事件${sfDetailP04}缺少payloadJson`,{p0:sfDetailP04}))(sfCopyParameter(event.sequence)))
}

function assertReleaseEffects(
  payload: TextOpenWorldEffectsAppliedEventPayloadV1,
  modules: TextOpenWorldParsedModulesV1,
): void {
  const effectsByKey = new Map(modules.actions.effects.map(effect => [effect.key, effect]))
  payload.plan.effects.forEach(effect => {
    const frozen = effectsByKey.get(effect.key)
    if (!frozen || !equal(frozen, effect)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_d401d7ed830ab7240c0a5f49",`Effect终态未匹配冻结Release定义:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(effect.key)))
  })
}

/**
 * Validates the visible event prefix synchronously and returns terminal Effect
 * evidence only. Cryptographic evidence verification remains the responsibility
 * of the canonical runtime read/import path; this projector never trusts a
 * payload without the same-Session and command-batch structure.
 */
function terminalEvidence(input: {
  sessionId: number
  projection: TextOpenWorldSessionProjectionV1
  modules: TextOpenWorldParsedModulesV1
  events: readonly ProductRuntimeEvent[]
}): TerminalEvidence[] {
  if (input.events.length < input.projection.lastEventSequence) {
    fail(((sfDetailP06,sfDetailP12)=>new SfProjectCopyText("/source_dd4d690c7abb7657400fd7de",`事件流未覆盖投影头:${sfDetailP06}<${sfDetailP12}`,{p0:sfDetailP06,p1:sfDetailP12}))(sfCopyParameter(input.events.length),sfCopyParameter(input.projection.lastEventSequence)))
  }
  const visible = input.events.slice(0, input.projection.lastEventSequence)
  // A concurrent refresh may have already read events beyond the independently
  // verified Projection head. They are neither current facts nor input to this
  // render, so do not parse or reject them until the Projection catches up.
  visible.forEach((event, index) => assertEventIndex(event, index + 1, input.sessionId))
  let pending: PendingCommand | null = null
  const terminals: TerminalEvidence[] = []

  for (const event of visible) {
    if (event.type === 'text-open-world.command.committed') {
      if (pending) fail(((sfDetailP07)=>new SfProjectCopyText("/source_66019d525f81eac7d2a79988",`上一命令尚未终结:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(pending.commandId)))
      const command = parseTextOpenWorldCommandEventPayloadV1(eventPayload(event))
      const envelope = command.envelope
      if (envelope.sessionId !== input.sessionId
        || envelope.commandId !== event.commandId
        || envelope.actorKey !== event.actorKey
        || envelope.baseSequence !== event.baseSequence
        || envelope.baseStateHash !== event.baseStateHash
        || envelope.baseSequence !== event.sequence - 1
        || command.resultingSequence !== event.sequence) {
        fail(((sfDetailP08)=>new SfProjectCopyText("/source_fcb3930ce4177164d98e87b7",`命令事件${sfDetailP08}包络与索引不一致`,{p0:sfDetailP08}))(sfCopyParameter(event.sequence)))
      }
      const action = input.modules.actions.actions.find(candidate => candidate.key === envelope.actionKey)
        ?? fail(((sfDetailP09)=>new SfProjectCopyText("/source_81af2573421c10c709b559e9",`命令引用未知冻结Action:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(envelope.actionKey)))
      pending = {
        commandId: envelope.commandId,
        sequence: event.sequence,
        actorKey: envelope.actorKey,
        actionLabel: action.label,
        ruleset: null,
        randomEventSequences: [],
      }
      continue
    }
    if (event.type === 'text-open-world.random.resolved') {
      if (!pending) fail(((sfDetailP010)=>new SfProjectCopyText("/source_335749734879c541a00a41e0",`随机证据事件${sfDetailP010}没有待处理命令`,{p0:sfDetailP010}))(sfCopyParameter(event.sequence)))
      const random = parseTextOpenWorldRandomResolvedEventPayloadV1(eventPayload(event))
      if (event.commandId != null || event.baseSequence != null || event.baseStateHash != null
        || event.actorKey !== pending.actorKey || event.targetKey != null
        || random.commandId !== pending.commandId || random.commandSequence !== pending.sequence
        || random.evidence.drawIndex !== pending.randomEventSequences.length
        || !equal(random.ruleset, input.projection.ruleset)
        || pending.ruleset != null && !equal(random.ruleset, pending.ruleset)) {
        fail(((sfDetailP011)=>new SfProjectCopyText("/source_e97ffd51d3b213ed8e009788",`随机证据事件${sfDetailP011}不属于当前命令批次`,{p0:sfDetailP011}))(sfCopyParameter(event.sequence)))
      }
      pending.ruleset = random.ruleset
      pending.randomEventSequences.push(event.sequence)
      continue
    }
    if (event.type === 'text-open-world.effects.applied') {
      if (!pending) fail(((sfDetailP012)=>new SfProjectCopyText("/source_605826993d4df25ea2aa4244",`Effect终态事件${sfDetailP012}没有待处理命令`,{p0:sfDetailP012}))(sfCopyParameter(event.sequence)))
      const applied = parseTextOpenWorldEffectsAppliedEventPayloadV1(eventPayload(event))
      if (event.commandId != null || event.baseSequence != null || event.baseStateHash != null
        || event.actorKey !== pending.actorKey || event.targetKey != null
        || applied.commandId !== pending.commandId || applied.commandSequence !== pending.sequence
        || !equal(applied.ruleset, input.projection.ruleset)
        || pending.ruleset != null && !equal(applied.ruleset, pending.ruleset)
        || !equal(applied.randomEventSequences, pending.randomEventSequences)) {
        fail(((sfDetailP013)=>new SfProjectCopyText("/source_e21a637e3a321738d1ed6dd9",`Effect终态事件${sfDetailP013}不属于当前命令批次`,{p0:sfDetailP013}))(sfCopyParameter(event.sequence)))
      }
      assertReleaseEffects(applied, input.modules)
      if (pending.actorKey !== 'player' && pending.actorKey !== 'system') {
        fail(((sfDetailP014)=>new SfProjectCopyText("/source_c19e802f1a7b1356a902d4b4",`Effect终态事件${sfDetailP014}来自未知命令Actor`,{p0:sfDetailP014}))(sfCopyParameter(event.sequence)))
      }
      terminals.push({
        event,
        payload: applied,
        actionLabel: pending.actionLabel,
        origin: pending.actorKey,
      })
      pending = null
    }
  }

  if ((pending?.commandId ?? null) !== input.projection.protocol.pendingCommandId
    || (pending?.sequence ?? null) !== input.projection.protocol.pendingCommandSequence) {
    fail(new SfProjectCopyText("/source_97b527ae9201df8f1135d77c",'事件流待处理命令与正式Projection不一致'))
  }
  return terminals
}

function effectDetail(
  effect: TextOpenWorldEffectDefinitionV1,
  modules: TextOpenWorldParsedModulesV1,
  disclosure: PlayerDisclosureScope,
  locale?: LangCode,
): string | null {
  const itemTitle = (key: string) => modules.items.items.find(item => item.key === key)?.title ?? null
  const skillTitle = (key: string) => modules.progression.skills.find(skill => skill.key === key)?.title ?? null
  const statusTitle = (key: string) => modules.progression.statuses.find(status => status.key === key)?.title ?? null
  const recipeTitle = (key: string) => modules.crafting.recipes.find(recipe => recipe.key === key)?.title ?? null
  const locationTitle = (key: string) => disclosure.locationKeys.has(key)
    ? modules.world.locations.find(location => location.key === key)?.title ?? null
    : null
  const actorName = (key: string) => disclosure.actorKeys.has(key)
    ? modules.actors.actors.find(actor => actor.key === key)?.name ?? null
    : null
  const factionTitle = (key: string) => disclosure.factionKeys.has(key)
    ? modules.actors.factions.find(faction => faction.key === key)?.title ?? null
    : null
  switch (effect.operation) {
    case 'change-player-resource': {
      const resource = effect.payload.resource === 'health' ? sfNotificationText(locale,"/source_45bc77bc1c58d0449b9b35c5",'生命') : sfNotificationText(locale,"/source_a9a673140eec8b10119ffc8f",'技能资源')
      return ((sfNoticeP0,sfNoticeP1)=>effect.payload.amount >= 0 ? sfNotificationText(locale,"/source_46057270600e173d9b0e3a06",`${sfNoticeP0}恢复${sfNoticeP1}点`,{p0:sfNoticeP0,p1:sfNoticeP1}) : sfNotificationText(locale,"/source_2c84b2ee6f17300560667ddd",`${sfNoticeP0}消耗${sfNoticeP1}点`,{p0:sfNoticeP0,p1:sfNoticeP1}))(`${(resource)}`,`${(Math.abs(effect.payload.amount))}`)
    }
    case 'grant-experience': return ((sfNoticeP0)=>sfNotificationText(locale,"/source_2d27f53aa937a15004e7ae6f",`获得${sfNoticeP0}点经验`,{p0:sfNoticeP0}))(`${(effect.payload.amount)}`)
    case 'apply-status': return statusTitle(effect.payload.statusKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_748be870000a11442e3a4867",`获得状态：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(statusTitle(effect.payload.statusKey))}`) : sfNotificationText(locale,"/source_7f8052ce7552bf8166e888ef",'角色状态发生变化')
    case 'remove-status': return statusTitle(effect.payload.statusKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_a72d8e80d8d2087d1e4f605c",`移除状态：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(statusTitle(effect.payload.statusKey))}`) : sfNotificationText(locale,"/source_7f8052ce7552bf8166e888ef",'角色状态发生变化')
    case 'grant-item': return effect.payload.ifAbsent
      ? itemTitle(effect.payload.itemKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_33212392fe18ba84041e6e97",`已持有：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(itemTitle(effect.payload.itemKey))}`) : sfNotificationText(locale,"/source_fb4dbba713e3be6f8152b3c0",'已持有相关物品')
      : itemTitle(effect.payload.itemKey) ? ((sfNoticeP0,sfNoticeP1)=>sfNotificationText(locale,"/source_c974e74f0e5d5972844e20ec",`获得${sfNoticeP0} × ${sfNoticeP1}`,{p0:sfNoticeP0,p1:sfNoticeP1}))(`${(itemTitle(effect.payload.itemKey))}`,`${(effect.payload.quantity)}`) : sfNotificationText(locale,"/source_67f449f00d9c6ea6f4db2839",'获得物品')
    case 'remove-item': return itemTitle(effect.payload.itemKey) ? ((sfNoticeP0,sfNoticeP1)=>sfNotificationText(locale,"/source_de8cb1e1b0d851cff204140b",`失去${sfNoticeP0} × ${sfNoticeP1}`,{p0:sfNoticeP0,p1:sfNoticeP1}))(`${(itemTitle(effect.payload.itemKey))}`,`${(effect.payload.quantity)}`) : sfNotificationText(locale,"/source_48b307590c9f1cd2b0d53bd5",'物品数量发生变化')
    case 'equip-item': return itemTitle(effect.payload.itemKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_f6654b692bdd70c61caaa3d4",`已装备：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(itemTitle(effect.payload.itemKey))}`) : sfNotificationText(locale,"/source_c4d90816cfbec6e2bcd28f2b",'装备已更新')
    case 'unequip-item': return itemTitle(effect.payload.itemKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_d0d7e5ba2f6795c798303bb1",`已卸下：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(itemTitle(effect.payload.itemKey))}`) : sfNotificationText(locale,"/source_c4d90816cfbec6e2bcd28f2b",'装备已更新')
    case 'learn-skill': return skillTitle(effect.payload.skillKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_533d15164b48f0f97f76bbd0",`学会技能：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(skillTitle(effect.payload.skillKey))}`) : sfNotificationText(locale,"/source_642cbb94d8a03bc9b256a6cd",'学会新技能')
    case 'learn-recipe': return recipeTitle(effect.payload.recipeKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_927a2df788d262c1e7d4654f",`学会配方：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(recipeTitle(effect.payload.recipeKey))}`) : sfNotificationText(locale,"/source_64107c6dd3f2fc6624788987",'学会新配方')
    case 'change-currency': return ((sfNoticeP0,sfNoticeP1)=>effect.payload.amount >= 0 ? sfNotificationText(locale,"/source_74f62b506a3218c5b626af03",`获得${sfNoticeP0}${sfNoticeP1}`,{p0:sfNoticeP0,p1:sfNoticeP1}) : sfNotificationText(locale,"/source_d00d1a34adcc36c6da94b951",`花费${sfNoticeP0}${sfNoticeP1}`,{p0:sfNoticeP0,p1:sfNoticeP1}))(`${(Math.abs(effect.payload.amount))}`,`${(modules.economy.currency.label)}`)
    case 'change-morality': return ((sfNoticeP0)=>effect.payload.amount >= 0 ? sfNotificationText(locale,"/source_0a42abb5bd6193bce7ed0d34",`道德评价提高${sfNoticeP0}`,{p0:sfNoticeP0}) : sfNotificationText(locale,"/source_bfef9e08f31a591bd26d7286",`道德评价降低${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(Math.abs(effect.payload.amount))}`)
    case 'change-faction-affinity': return factionTitle(effect.payload.factionKey)
      ? ((sfNoticeP0,sfNoticeP1)=>effect.payload.amount >= 0 ? sfNotificationText(locale,"/source_ec0d8ec24f46200819b43298",`${sfNoticeP0}亲合度提高${sfNoticeP1}`,{p0:sfNoticeP0,p1:sfNoticeP1}) : sfNotificationText(locale,"/source_6c99ff06ca7f7c28e4d3a3c0",`${sfNoticeP0}亲合度降低${sfNoticeP1}`,{p0:sfNoticeP0,p1:sfNoticeP1}))(`${(factionTitle(effect.payload.factionKey))}`,`${(Math.abs(effect.payload.amount))}`)
      : sfNotificationText(locale,"/source_dc67765114201e6d3865fdea",'阵营态度发生变化')
    case 'set-story-modifier': return actorName(effect.payload.actorKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_5a7bcdff52035998228e5c92",`${sfNoticeP0}对你的态度发生变化`,{p0:sfNoticeP0}))(`${(actorName(effect.payload.actorKey))}`) : sfNotificationText(locale,"/source_784a168b56f18b8999bd958f",'角色态度发生变化')
    case 'reveal-knowledge': {
      if (effect.payload.visibility !== 'known') return sfNotificationText(locale,"/source_c46f54b7a886783520ebb710",'获得一条新线索')
      const title = modules.knowledge.entries.find(entry => entry.key === effect.payload.knowledgeKey)?.title
      return title ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_26743963aeb8c98c0f36f1fe",`确认线索：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(title)}`) : sfNotificationText(locale,"/source_fea78504b5cbf499daa0520a",'确认一条新线索')
    }
    case 'reveal-location': return locationTitle(effect.payload.locationKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_ea67421a0735dd45b6de6553",`发现地点：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(locationTitle(effect.payload.locationKey))}`) : sfNotificationText(locale,"/source_4609b4f43ba3bfd1608428a8",'发现新地点')
    case 'unlock-fast-travel': {
      const point = modules.world.fastTravelPoints.find(candidate => candidate.key === effect.payload.fastTravelPointKey)
      return point && locationTitle(point.locationKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_93b6c0a5f16b62eeb17cc6a7",`解锁快速旅行：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(locationTitle(point.locationKey))}`) : sfNotificationText(locale,"/source_653da73e384d5f3d56da0536",'解锁快速旅行点')
    }
    case 'enter-location': return locationTitle(effect.payload.locationKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_a9fec01b7da0d6c9062518d0",`抵达：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(locationTitle(effect.payload.locationKey))}`) : sfNotificationText(locale,"/source_7ebbe1460080b26aacf6a8c9",'抵达新地点')
    case 'start-travel': return locationTitle(effect.payload.destinationLocationKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_5d98681d2ec62f124eb9fe9b",`启程前往：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(locationTitle(effect.payload.destinationLocationKey))}`) : sfNotificationText(locale,"/source_c13e2f50070b0f35e2c4758e",'开始旅行')
    case 'start-combat': return modules.combat.encounters.find(encounter => encounter.key === effect.payload.encounterKey)?.title
      ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_b12212259e6b2eb0c02c6383",`遭遇战斗：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(modules.combat.encounters.find(encounter => encounter.key === effect.payload.encounterKey)!.title)}`)
      : sfNotificationText(locale,"/source_318d757c4236206e3ba3cdf3",'战斗开始')
    case 'resolve-combat': return effect.payload.outcome === 'victory' ? sfNotificationText(locale,"/source_7c4828c731a3085a7c193bf6",'战斗胜利') : effect.payload.outcome === 'defeat' ? sfNotificationText(locale,"/source_1715161c2e757e05232bbd05",'战斗失败') : sfNotificationText(locale,"/source_ad334257d6e578b5af02286e",'已经脱离战斗')
    case 'rest': return sfNotificationText(locale,"/source_fc40d92d2d76a498b7b6678c",'休整完成')
    case 'respawn': return sfNotificationText(locale,"/source_1f5fb34b714e6955573ade02",'已在安全地点复苏')
    case 'change-actor-state': return actorName(effect.payload.actorKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_36a790cb45fc07640331927c",`${sfNoticeP0}的状态发生重要变化`,{p0:sfNoticeP0}))(`${(actorName(effect.payload.actorKey))}`) : sfNotificationText(locale,"/source_af8cbd8113f39416cd3284f1",'一名角色的状态发生重要变化')
    case 'change-region-state': return disclosure.regionKeys.has(effect.payload.regionKey)
      && modules.world.regions.find(region => region.key === effect.payload.regionKey)?.title
      ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_5f5240bd49128efdd3371e7b",`${sfNoticeP0}的局势发生变化`,{p0:sfNoticeP0}))(`${(modules.world.regions.find(region => region.key === effect.payload.regionKey)!.title)}`)
      : sfNotificationText(locale,"/source_cdb7be8a896d95172941b5e4",'地区局势发生变化')
    case 'set-world-flag': return sfNotificationText(locale,"/source_a44031578866d043e04b39ca",'世界状态发生变化')
    case 'earn-achievement': return modules.knowledge.achievements.find(achievement => achievement.key === effect.payload.achievementKey)?.title
      ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_e01f4d62ceb26da1efe8f143",`获得成就：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(modules.knowledge.achievements.find(achievement => achievement.key === effect.payload.achievementKey)!.title)}`)
      : sfNotificationText(locale,"/source_1fdfbe2b4815fbadf985ed5e",'获得新成就')
    case 'unlock-ending': return modules.narrative.endings.find(ending => ending.key === effect.payload.endingKey)?.title
      ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_c070434e3d997cb57deb897a",`解锁结局：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(modules.narrative.endings.find(ending => ending.key === effect.payload.endingKey)!.title)}`)
      : sfNotificationText(locale,"/source_f74becd0986778b8d2b4fa32",'解锁新结局')
    case 'reach-ending': return modules.narrative.endings.find(ending => ending.key === effect.payload.endingKey)?.title
      ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_d8b47afee83800f3643f9668",`抵达结局：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(modules.narrative.endings.find(ending => ending.key === effect.payload.endingKey)!.title)}`)
      : sfNotificationText(locale,"/source_a7efc1230529d985c62bc0c5",'故事抵达结局')
    case 'perform-crafting': return recipeTitle(effect.payload.recipeKey) ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_d81bcb90ee01748e156582c0",`完成制作：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(recipeTitle(effect.payload.recipeKey))}`) : sfNotificationText(locale,"/source_b7b1c75dd57ad2b8b5efbdf5",'制作完成')
    case 'transition-quest':
    case 'complete-objective':
    case 'claim-quest-reward':
    case 'track-quest':
    case 'untrack-quest':
    case 'fast-travel':
    case 'advance-time':
    case 'settle-weather':
    case 'settle-actor-schedules':
    case 'initialize-combat':
    case 'settle-combat-state':
    case 'perform-combat-action':
    case 'prove-purchase':
    case 'perform-transaction':
    case 'settle-director': return null
  }
}

function resolvedRandomEvent(input: {
  locale?: LangCode
  authorization: TextOpenWorldDirectorSettlementAuthorizationV1
  payload: TextOpenWorldEffectsAppliedEventPayloadV1
  modules: TextOpenWorldParsedModulesV1
}): { headline: string; details: string[] } | null {
  const { authorization, payload, modules, locale } = input
  const selection = authorization.selection
  if (selection.outcomeKind !== 'random-event' || payload.outcome === 'failure' || authorization.randomRequests.length < 1) return null
  const event = modules.director.randomEvents.find(candidate => candidate.key === selection.sourceKey)
  if (!event || !event.regionKeys.includes(authorization.regionKey)
    || event.fingerprint !== selection.fingerprint
    || event.rumorKey !== selection.rumorKey
    || !equal(event.effectKeys, selection.effectKeys)) return null
  const settleEffects = payload.plan.effects.filter(effect => effect.operation === 'settle-director')
  const dynamicEffects = payload.plan.effects.filter(effect => effect.operation !== 'settle-director').map(effect => effect.key)
  if (settleEffects.length !== 1 || !equal(dynamicEffects, selection.effectKeys)) return null
  if (modules.narrative.version !== 2) return null
  const presentations = modules.narrative.randomEventPresentations.filter(candidate => candidate.randomEventKey === event.key)
  if (presentations.length !== 1 || presentations[0].rumorKey !== event.rumorKey) return null
  return {
    headline: ((sfNoticeP0)=>sfNotificationText(locale,"/source_e2e9009d784240c9710adb7d",`随机事件已发生：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(event.title)}`),
    details: uniqueDetails([presentations[0].resolutionText]),
  }
}

function authorizationPresentation(input: {
  locale?: LangCode
  authorization: NonNullable<TextOpenWorldEffectsAppliedEventPayloadV1['plan']['authorization']>
  payload: TextOpenWorldEffectsAppliedEventPayloadV1
  modules: TextOpenWorldParsedModulesV1
  projection: TextOpenWorldSessionProjectionV1
  disclosure: PlayerDisclosureScope
}): { category: TextOpenWorldPlayerNotificationCategoryV1; headline: string; details: string[]; priority: 'normal' | 'important' | 'critical'; worldMinute: number | null } | null {
  const { authorization, payload, modules, projection, disclosure, locale } = input
  if (authorization.kind === 'director-settlement') {
    const random = resolvedRandomEvent({ authorization, payload, modules, locale })
    if (authorization.selection.outcomeKind === 'random-event') return random ? {
      category: 'random-event', headline: random.headline, details: random.details, priority: 'important', worldMinute: authorization.worldMinute,
    } : null
    if (payload.outcome === 'failure') return null
    if (authorization.selection.outcomeKind === 'fixed-quest' || authorization.selection.outcomeKind === 'template-quest') {
      const instance = authorization.selection.questInstanceKey
        ? projection.state.quests.instancesByKey[authorization.selection.questInstanceKey]
        : null
      if (!instance || !DISCLOSED_QUEST_STATUSES.has(instance.status) || instance.offeredAtWorldMinute == null) return null
      const quest = modules.quests.quests.find(candidate => candidate.key === authorization.selection.definitionKey)
      const variant = modules.presentation.taskTextVariants.find(candidate => candidate.key === authorization.selection.variantTextKey)
      if (!quest) return null
      return {
        category: 'quest', headline: sfNotificationText(locale,"/source_57bde6780856fb1129d7b400",'新的地区任务已经出现'), details: uniqueDetails([variant?.title ?? quest.title]),
        priority: 'important', worldMinute: authorization.worldMinute,
      }
    }
    const regions = authorization.regionChanges.map(change => disclosure.regionKeys.has(change.regionKey)
      ? modules.world.regions.find(region => region.key === change.regionKey)?.title ?? null
      : null)
    if (!regions.some(Boolean)) return null
    return {
      category: 'world', headline: sfNotificationText(locale,"/source_94eb3ab07365083bc653047f",'地区局势已经演化'), details: uniqueDetails(regions.map(title => title ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_bb011a3b960b8e1bf72dd7fb",`${sfNoticeP0}出现了新的变化`,{p0:sfNoticeP0}))(`${(title)}`) : null)),
      priority: 'normal', worldMinute: authorization.worldMinute,
    }
  }
  if (payload.outcome === 'failure') return null
  if (authorization.kind === 'quest-transition') {
    const finalInstance = projection.state.quests.instancesByKey[authorization.instanceKey]
    if (!finalInstance || !DISCLOSED_QUEST_STATUSES.has(finalInstance.status) || finalInstance.offeredAtWorldMinute == null) return null
    const quest = modules.quests.quests.find(candidate => candidate.key === authorization.definitionKey)
    if (!quest) return null
    const finalStatus = authorization.transitions[authorization.transitions.length - 1]?.toStatus
    const statusLabel: Record<string, string> = {
      available: sfNotificationText(locale,"/source_1e00a8c6758b0c78c744281e",'已经开放'), revealed: sfNotificationText(locale,"/source_5b12467c0fc7b92c85e10910",'已经揭示'), accepted: sfNotificationText(locale,"/source_e74c8fa05ad38eade87dc740",'已经接受'), active: sfNotificationText(locale,"/source_055da4d50c7e652466572e71",'正在进行'), suspended: sfNotificationText(locale,"/source_7accc34240db483794863217",'已经暂停'),
      completed: sfNotificationText(locale,"/source_7bc40dc3cf5751221af753d9",'已经完成'), failed: sfNotificationText(locale,"/source_03f40682f4e5cedd9c6b881f",'已经失败'), expired: sfNotificationText(locale,"/source_176b7bc8c991fb9f4d5850ff",'已经过期'), abandoned: sfNotificationText(locale,"/source_a2c4370ba46133b445fe050c",'已经放弃'), withdrawn: sfNotificationText(locale,"/source_f9b824eb9e3fe82ea6d6d2e2",'已经撤回'),
    }
    return {
      category: 'quest', headline: ((sfNoticeP0)=>sfNotificationText(locale,"/source_82e83c8da564f17f1e32815f",`任务更新：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(quest.title)}`), details: uniqueDetails([statusLabel[finalStatus] ?? sfNotificationText(locale,"/source_29ba62f2a1d1fcddd0bb040f",'任务状态已经更新')]),
      priority: ['completed', 'failed', 'expired'].includes(finalStatus) ? 'important' : 'normal', worldMinute: authorization.worldMinute,
    }
  }
  if (authorization.kind === 'quest-objective') {
    const objective = modules.quests.objectives.find(candidate => candidate.key === authorization.objectiveKey)
    return objective ? {
      category: 'quest', headline: sfNotificationText(locale,"/source_aa952c9a077c5abf367823a9",'任务目标已完成'), details: uniqueDetails([objective.title]), priority: 'important', worldMinute: authorization.worldMinute,
    } : null
  }
  if (authorization.kind === 'quest-tracking') {
    const quest = modules.quests.quests.find(candidate => candidate.key === authorization.definitionKey)
    return quest ? {
      category: 'quest', headline: authorization.operation === 'track' ? sfNotificationText(locale,"/source_0333e35901daf7a39c8b29ce",'任务已加入追踪') : sfNotificationText(locale,"/source_19821b5168b4a857d8d76954",'任务已取消追踪'),
      details: uniqueDetails([quest.title]), priority: 'normal', worldMinute: authorization.worldMinute,
    } : null
  }
  if (authorization.kind === 'reward') {
    const reward = modules.items.rewardContracts.find(candidate => candidate.key === authorization.rewardKey)
    return reward ? {
      category: 'inventory', headline: sfNotificationText(locale,"/source_5ba0992af6735318d0f4c526",'奖励已经领取'), details: uniqueDetails([reward.title]), priority: 'important', worldMinute: null,
    } : null
  }
  if (authorization.kind === 'fast-travel') {
    const destination = disclosure.locationKeys.has(authorization.destinationLocationKey)
      ? modules.world.locations.find(candidate => candidate.key === authorization.destinationLocationKey)
      : null
    return destination ? {
      category: 'world', headline: ((sfNoticeP0)=>sfNotificationText(locale,"/source_101a85eaeb2831634d84888d",`已抵达：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(destination.title)}`), details: [], priority: 'normal',
      worldMinute: authorization.baseWorldMinute + authorization.travelMinutes,
    } : null
  }
  if (authorization.kind === 'weather-settlement') {
    const changes = authorization.changes.filter(change => change.fromWeatherKey !== change.toWeatherKey).map(change => {
      const region = disclosure.regionKeys.has(change.regionKey)
        ? modules.world.regions.find(candidate => candidate.key === change.regionKey)
        : null
      const weather = modules['time-weather'].weather.find(candidate => candidate.key === change.toWeatherKey)
      return region && weather ? ((sfNoticeP0,sfNoticeP1)=>sfNotificationText(locale,"/source_591e922d0c1cd98be26df706",`${sfNoticeP0}转为${sfNoticeP1}`,{p0:sfNoticeP0,p1:sfNoticeP1}))(`${(region.title)}`,`${(weather.label)}`) : null
    })
    return changes.some(Boolean) ? {
      category: 'world', headline: sfNotificationText(locale,"/source_6501b2e8c4e906cca5054db2",'天气发生变化'), details: uniqueDetails(changes), priority: 'normal', worldMinute: authorization.worldMinute,
    } : null
  }
  if (authorization.kind === 'actor-schedule-settlement') return null
  if (authorization.kind === 'crime') {
    const actor = disclosure.actorKeys.has(authorization.targetActorKey)
      ? modules.actors.actors.find(candidate => candidate.key === authorization.targetActorKey)
      : null
    return {
      category: 'relationship', headline: authorization.outcome === 'success' ? sfNotificationText(locale,"/source_670d839c5762c6e591ff75ed",'行动后果已经结算') : sfNotificationText(locale,"/source_a4e6f2ed98c6d8c79640c8e9",'行动没有成功'),
      details: uniqueDetails([actor ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_11caae94f3ebc77cca0787c0",`${sfNoticeP0}及附近目击者可能改变对你的态度`,{p0:sfNoticeP0}))(`${(actor.name)}`) : sfNotificationText(locale,"/source_3fba6288019ef9578d694ab4",'附近人物可能改变对你的态度')]),
      priority: 'important', worldMinute: authorization.worldMinute,
    }
  }
  if (authorization.kind === 'combat-transition') {
    if (!authorization.intent.startsWith('finish-')) return null
    const headline = authorization.afterStatus === 'victory' ? sfNotificationText(locale,"/source_7c4828c731a3085a7c193bf6",'战斗胜利') : authorization.afterStatus === 'defeat' ? sfNotificationText(locale,"/source_1715161c2e757e05232bbd05",'战斗失败') : sfNotificationText(locale,"/source_ad334257d6e578b5af02286e",'已经脱离战斗')
    return { category: 'combat', headline, details: [], priority: 'critical', worldMinute: null }
  }
  if (authorization.kind === 'combat-action') return null
  if (authorization.kind === 'crafting') {
    const recipe = modules.crafting.recipes.find(candidate => candidate.key === authorization.recipeKey)
    return recipe ? {
      category: 'inventory', headline: sfNotificationText(locale,"/source_b7b1c75dd57ad2b8b5efbdf5",'制作完成'), details: uniqueDetails([`${recipe.title} × ${authorization.quantity}`]),
      priority: 'normal', worldMinute: authorization.baseWorldMinute + authorization.timeCostMinutes,
    } : null
  }
  if (authorization.kind === 'transaction') {
    const item = modules.items.items.find(candidate => candidate.key === authorization.itemKey)
    return item ? {
      category: 'inventory', headline: authorization.transactionKind === 'buy' ? sfNotificationText(locale,"/source_18529c3533b2d5b148e4db35",'购买完成') : sfNotificationText(locale,"/source_62558042a77f32f5f3ebf774",'出售完成'),
      details: uniqueDetails([`${item.title} × ${authorization.quantity}`]), priority: 'normal', worldMinute: authorization.worldMinute,
    } : null
  }
  return null
}

function categoryForEffects(effects: readonly TextOpenWorldEffectDefinitionV1[]): TextOpenWorldPlayerNotificationCategoryV1 {
  if (effects.some(effect => ['earn-achievement', 'unlock-ending', 'reach-ending'].includes(effect.operation))) return 'achievement'
  if (effects.some(effect => ['change-morality', 'change-faction-affinity', 'set-story-modifier'].includes(effect.operation))) return 'relationship'
  if (effects.some(effect => ['start-combat', 'resolve-combat', 'perform-combat-action'].includes(effect.operation))) return 'combat'
  if (effects.some(effect => ['grant-item', 'remove-item', 'equip-item', 'unequip-item', 'learn-recipe', 'change-currency', 'perform-crafting', 'perform-transaction'].includes(effect.operation))) return 'inventory'
  if (effects.some(effect => ['reveal-location', 'unlock-fast-travel', 'enter-location', 'start-travel', 'fast-travel', 'change-region-state', 'set-world-flag'].includes(effect.operation))) return 'world'
  return 'player'
}

function notificationFor(
  terminal: TerminalEvidence,
  modules: TextOpenWorldParsedModulesV1,
  projection: TextOpenWorldSessionProjectionV1,
  disclosure: PlayerDisclosureScope,
  sessionId: number,
  locale?: LangCode,
): TextOpenWorldPlayerNotificationV1 | null {
  const authorization = terminal.payload.plan.authorization
  const authored = authorization
    ? authorizationPresentation({ authorization, payload: terminal.payload, modules, projection, disclosure, locale })
    : null
  if (authorization?.kind === 'director-settlement' && authorization.selection.outcomeKind === 'random-event' && !authored) return null
  const details = authored?.details ?? uniqueDetails(terminal.payload.plan.effects.map(effect => effectDetail(effect, modules, disclosure, locale)))
  if (!authored && (terminal.payload.outcome === 'failure' || details.length === 0)) return null
  const arrival = terminal.payload.plan.effects.find(effect => effect.operation === 'enter-location')
  const arrivalTitle = arrival?.operation === 'enter-location' && disclosure.locationKeys.has(arrival.payload.locationKey)
    ? modules.world.locations.find(location => location.key === arrival.payload.locationKey)?.title
    : null
  const headline = authored?.headline ?? (arrival ? arrivalTitle ? ((sfNoticeP0)=>sfNotificationText(locale,"/source_101a85eaeb2831634d84888d",`已抵达：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(arrivalTitle)}`) : sfNotificationText(locale,"/source_756fc0d035e6fa5860fb6c2a",'已抵达新地点') : ((sfNoticeP0)=>sfNotificationText(locale,"/source_1ec92cae061081555c86da3a",`${sfNoticeP0}已结算`,{p0:sfNoticeP0}))(`${(terminal.actionLabel)}`))
  return {
    id: `text-open-world-notification:${sessionId}:${terminal.event.sequence}`,
    sessionId,
    effectsEventSequence: terminal.event.sequence,
    origin: terminal.origin,
    category: authored?.category ?? categoryForEffects(terminal.payload.plan.effects),
    priority: authored?.priority ?? 'normal',
    headline: boundedText(headline, MAXIMUM_HEADLINE_LENGTH),
    details,
    worldMinute: authored?.worldMinute ?? null,
    randomEventStatus: authorization?.kind === 'director-settlement' && authorization.selection.outcomeKind === 'random-event'
      ? 'resolved'
      : null,
  }
}

/**
 * Projects bounded player-visible changes from canonical terminal Effect events.
 * Director history, seen-random-event mirrors and PRNG evidence are never used
 * as current/random-event presentation evidence.
 */
export function projectTextOpenWorldPlayerNotificationsV1(input: {
  locale?: LangCode
  sessionId: number
  projection: TextOpenWorldSessionProjectionV1 | unknown
  events: readonly ProductRuntimeEvent[]
  limit?: number
}): TextOpenWorldPlayerNotificationV1[] {
  if (!Number.isSafeInteger(input.sessionId) || input.sessionId < 1) fail(new SfProjectCopyText("/source_613d8c43bffb3278fe49ea05",'sessionId无效'))
  const limit = input.limit ?? DEFAULT_NOTIFICATION_LIMIT
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAXIMUM_NOTIFICATION_LIMIT) fail(new SfProjectCopyText("/source_8c4c90cc1f99a5a33b8a98d4",'limit无效'))
  const projection = parseTextOpenWorldSessionProjectionV1(input.projection)
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const disclosure = playerDisclosureScope(projection, modules)
  const notifications = terminalEvidence({ sessionId: input.sessionId, projection, modules, events: input.events })
    .map(terminal => notificationFor(terminal, modules, projection, disclosure, input.sessionId, input.locale))
    .filter((notification): notification is TextOpenWorldPlayerNotificationV1 => notification != null)
  return notifications.slice(-limit)
}

/** Presentation only; keep the sealed command receipt and its raw evidence intact. */
export function projectTextOpenWorldPlayerFeedbackV1(
  feedback: TextOpenWorldFeedbackReceiptV1,
  notifications: readonly TextOpenWorldPlayerNotificationV1[],
  locale?: LangCode,
): TextOpenWorldFeedbackReceiptV1['presentation'] {
  if (!feedback.outcomeCommitted || !feedback.presentation.mayNarrateSuccess
    || !['succeeded', 'degraded'].includes(feedback.status)) return renderFeedbackPresentation(feedback.presentation, locale)
  const notification = notifications.find(item => item.sessionId === feedback.sessionId
    && item.effectsEventSequence === feedback.resultingSequence
    && feedback.evidenceEventSequences.includes(item.effectsEventSequence))
  return {
    headline: notification?.headline ?? sfNotificationText(locale,"/source_bd2547ddd9f18bb749d38462",'行动已结算'),
    details: [...(notification?.details ?? []), ...(feedback.degradation
      ? [((sfNoticeP0)=>sfNotificationText(locale,"/source_cbeb6e9b624e2dddda6cbfa6",`降级原因：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(feedback.degradation.message)}`), ((sfNoticeP0)=>sfNotificationText(locale,"/source_bc1cd14c98516ad618667002",`替代表现：${sfNoticeP0}`,{p0:sfNoticeP0}))(`${(feedback.degradation.fallback)}`)] : [])],
    mayNarrateSuccess: true,
  }
}
