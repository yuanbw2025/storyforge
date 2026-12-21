import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  ProductRuntimeEvent,
  TextOpenWorldQuestDeadlineProjectionV1,
  TextOpenWorldQuestHistoryEntryV1,
  TextOpenWorldQuestHistoryKindV1,
  TextOpenWorldQuestInstanceV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldEffectsAppliedEventPayloadV1 } from './event-contract'
import { parseTextOpenWorldModulesV1 } from './modules'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_fe16792af543f3708e46d4a4", `[text-open-world-quest-history] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function payload(event: ProductRuntimeEvent): unknown {
  try { return JSON.parse(event.payloadJson) } catch { fail(((sfDetailP0)=>new SfProjectCopyText("/source_e5a9a04f450afe52a8ed269a",`事件${sfDetailP0}不是合法JSON`,{p0:sfDetailP0}))(sfCopyParameter(event.sequence))) }
}

const INTENT_KIND: Partial<Record<string, TextOpenWorldQuestHistoryKindV1>> = {
  accept: 'accepted', activate: 'activated', suspend: 'suspended', resume: 'resumed',
  'advance-stage': 'stage-advanced', complete: 'completed', fail: 'failed', abandon: 'abandoned',
  expire: 'expired', withdraw: 'withdrawn', reoffer: 'reoffered',
}

/** Read-only task ledger rebuilt from canonical Effect events; it owns no duplicate persistence. */
export function projectTextOpenWorldQuestHistoryV1(input: {
  runtimePackage: TextOpenWorldRuntimePackageV1 | string | unknown
  events: readonly ProductRuntimeEvent[]
  instanceKey?: string | null
}, locale?: LangCode): TextOpenWorldQuestHistoryEntryV1[] {
  const separator = locale && locale !== 'zh-CN' ? ': ' : '：'
  const space = locale && locale !== 'zh-CN' ? ' ' : ''
  const HISTORY_KIND_LABEL: Partial<Record<TextOpenWorldQuestHistoryKindV1, string>> = {
    accepted: formatProjectCopyText(locale, '/source_9115adba6e8322d52b61dcfd', '已接取'),
    activated: formatProjectCopyText(locale, '/source_39198d42f3794824e6c724a7', '已开始'),
    suspended: formatProjectCopyText(locale, '/source_d6bfdd862c2ac6e2acb47cff', '进入等待'),
    resumed: formatProjectCopyText(locale, '/source_15a4ae5dbc3ef7034879e5cb', '继续推进'),
    completed: formatProjectCopyText(locale, '/source_07f50d7f3254b209c25788c1', '已完成'),
    failed: formatProjectCopyText(locale, '/source_f76879ee1935a901afbb17e2', '永久失败'),
    abandoned: formatProjectCopyText(locale, '/source_b6719689189554a458cc745a', '已放弃'),
    expired: formatProjectCopyText(locale, '/source_2fe0e3339ac4d1bb337b06c5', '已过期'),
    withdrawn: formatProjectCopyText(locale, '/source_7c50995dd29c50a32d736c8f', '已撤回'),
    reoffered: formatProjectCopyText(locale, '/source_b5f6bd0d6e1a8cb666a65014', '已重新开放'),
  }
  const modules = parseTextOpenWorldModulesV1(input.runtimePackage)
  const definitions = new Map(modules.quests.quests.map(definition => [definition.key, definition]))
  const stages = new Map(modules.quests.stages.map(stage => [stage.key, stage]))
  const objectives = new Map(modules.quests.objectives.map(objective => [objective.key, objective]))
  const ordered = [...input.events].sort((left, right) => left.sequence - right.sequence)
  if (new Set(ordered.map(event => event.sequence)).size !== ordered.length) fail(new SfProjectCopyText("/source_ed93c16272353dcd290323fb",'事件序号不能重复'))
  const history: TextOpenWorldQuestHistoryEntryV1[] = []
  const append = (entry: TextOpenWorldQuestHistoryEntryV1) => {
    if (!input.instanceKey || input.instanceKey === entry.instanceKey) history.push(entry)
  }
  for (const event of ordered) {
    if (event.type !== 'text-open-world.effects.applied') continue
    const applied = parseTextOpenWorldEffectsAppliedEventPayloadV1(payload(event))
    const authorization = applied.plan.authorization
    if (authorization?.kind === 'quest-transition') {
      const definition = definitions.get(authorization.definitionKey) ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_34b2896ba00a6869f2196df5",`历史引用未知任务定义:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(authorization.definitionKey)))
      authorization.transitions.forEach(step => {
        const kind = INTENT_KIND[step.intent]
        if (!kind) return
        const stageTitle = step.stageKey ? stages.get(step.stageKey)?.title : null
        append({
          sequence: event.sequence, commandId: applied.commandId, instanceKey: authorization.instanceKey,
          definitionKey: authorization.definitionKey, kind, worldMinute: authorization.worldMinute,
          stageKey: step.stageKey, objectiveKey: null, trackingSlot: null,
          summary: kind === 'stage-advanced' && stageTitle
            ? formatProjectCopyText(locale, '/source_61cd34f61d7ad0cb839c7505', `${definition.title}推进至“${stageTitle}”`, { p0: definition.title, p1: stageTitle })
            : `${definition.title}${separator}${HISTORY_KIND_LABEL[kind] ?? kind}`,
        })
      })
    } else if (authorization?.kind === 'quest-objective') {
      const definition = definitions.get(authorization.definitionKey) ?? fail(((sfDetailP03)=>new SfProjectCopyText("/source_34b2896ba00a6869f2196df5",`历史引用未知任务定义:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(authorization.definitionKey)))
      const objective = objectives.get(authorization.objectiveKey) ?? fail(((sfDetailP04)=>new SfProjectCopyText("/source_b2576b94713dbe71e3ba6db4",`历史引用未知Objective:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(authorization.objectiveKey)))
      append({
        sequence: event.sequence, commandId: applied.commandId, instanceKey: authorization.instanceKey,
        definitionKey: authorization.definitionKey, kind: 'objective-completed', worldMinute: authorization.worldMinute,
        stageKey: authorization.stageKey, objectiveKey: authorization.objectiveKey, trackingSlot: null,
        summary: formatProjectCopyText(locale, '/source_ad8081ee697ca60486d88788', `${definition.title}：完成“${objective.title}”`, { p0: definition.title, p1: objective.title }),
      })
    } else if (authorization?.kind === 'quest-tracking') {
      const definition = definitions.get(authorization.definitionKey) ?? fail(((sfDetailP05)=>new SfProjectCopyText("/source_34b2896ba00a6869f2196df5",`历史引用未知任务定义:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(authorization.definitionKey)))
      append({
        sequence: event.sequence, commandId: applied.commandId, instanceKey: authorization.instanceKey,
        definitionKey: authorization.definitionKey, kind: authorization.operation === 'track' ? 'tracked' : 'untracked',
        worldMinute: authorization.worldMinute, stageKey: null, objectiveKey: null, trackingSlot: authorization.slot,
        summary: `${authorization.operation === 'track' ? formatProjectCopyText(locale, '/source_4cabac04105746eb7cebc27f', '追踪') : formatProjectCopyText(locale, '/source_a772c930dffa91933060c8a6', '取消追踪')}${space}${authorization.slot === 'primary' ? formatProjectCopyText(locale, '/source_95cb8b370ebc3b734e274e1f', '主任务') : formatProjectCopyText(locale, '/source_ff3af9ab9e4301694d267ba1', 'HUD任务')}${separator}${definition.title}`,
      })
    } else if (authorization?.kind === 'reward') {
      const marker = applied.plan.effects.find(effect => effect.operation === 'claim-quest-reward')
      if (marker?.operation !== 'claim-quest-reward') continue
      const definition = definitions.get(marker.payload.questKey) ?? fail(((sfDetailP06)=>new SfProjectCopyText("/source_95dbc64363524a8d54bdeecb",`历史引用未知奖励任务:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(marker.payload.questKey)))
      append({
        sequence: event.sequence, commandId: applied.commandId, instanceKey: authorization.sourceInstanceKey,
        definitionKey: definition.key, kind: 'reward-claimed',
        worldMinute: null,
        stageKey: null, objectiveKey: null, trackingSlot: null, summary: formatProjectCopyText(locale, '/source_4c0a26603ad95a1a0fba19c9', `${definition.title}：奖励已领取`, { p0: definition.title }),
      })
    }
  }
  return history
}

export function projectTextOpenWorldQuestDeadlineV1(
  instance: Pick<TextOpenWorldQuestInstanceV1, 'deadlineWorldMinute'>,
  worldMinute: number,
  locale?: LangCode,
): TextOpenWorldQuestDeadlineProjectionV1 {
  if (!Number.isSafeInteger(worldMinute) || worldMinute < 0) fail(new SfProjectCopyText("/source_1e16c7116b3200ba6a19c1f1",'worldMinute无效'))
  if (instance.deadlineWorldMinute == null) return { deadlineWorldMinute: null, remainingMinutes: null, expired: false, label: null }
  const remainingMinutes = Math.max(0, instance.deadlineWorldMinute - worldMinute)
  const expired = worldMinute >= instance.deadlineWorldMinute
  if (expired) return { deadlineWorldMinute: instance.deadlineWorldMinute, remainingMinutes: 0, expired: true, label: formatProjectCopyText(locale, '/source_b9d8853e0ce7e6ea079c61e6', '已到期') }
  const days = Math.floor(remainingMinutes / 1440)
  const hours = Math.floor((remainingMinutes % 1440) / 60)
  const minutes = remainingMinutes % 60
  const join = locale && locale !== 'zh-CN' ? ' ' : ''
  const hourSuffix = days && hours
    ? join + formatProjectCopyText(locale, '/source_230784b15dbd430331a73235', `${hours}小时`, { p0: hours }) : ''
  const minuteSuffix = !days && hours && minutes
    ? join + formatProjectCopyText(locale, '/source_e235256e9729652257e7e4b7', `${minutes}分钟`, { p0: minutes }) : ''
  const label = days > 0
    ? formatProjectCopyText(locale, '/source_1984bfaea069e7646b828951', `剩余${days}天${hourSuffix}`, { p0: days, p1: hourSuffix })
    : hours > 0
      ? formatProjectCopyText(locale, '/source_b3bf508354896a9f2fbd1cf5', `剩余${hours}小时${minuteSuffix}`, { p0: hours, p1: minuteSuffix })
      : formatProjectCopyText(locale, '/source_0e6930763eea1d6cfeb30984', `剩余${minutes}分钟`, { p0: minutes })
  return { deadlineWorldMinute: instance.deadlineWorldMinute, remainingMinutes, expired: false, label }
}
