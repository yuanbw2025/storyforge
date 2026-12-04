import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  TextOpenWorldActorScheduleSettlementAuthorizationV1,
  TextOpenWorldEffectDefinitionV1,
  TextOpenWorldEffectStateV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_b0694c5886c70f8e0a674ab9", `[text-open-world-actors] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

type ActorStateEffect = Extract<TextOpenWorldEffectDefinitionV1, { operation: 'change-actor-state' }>

function expectedActorState(
  modules: TextOpenWorldParsedModulesV1,
  state: TextOpenWorldEffectStateV1,
  effect: ActorStateEffect,
) {
  const definition = modules.actors.actors.find(actor => actor.key === effect.payload.actorKey)
    ?? fail(((sfDetailP0)=>new SfProjectCopyText("/source_762a8a82f74577f72fdeb2ed",`角色定义不存在:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(effect.payload.actorKey)))
  const before = state.actors[effect.payload.actorKey] ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_e028dacbe3cd635384773640",`角色运行状态不存在:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(effect.payload.actorKey)))
  const { cause } = effect.payload
  if (!before.alive && effect.payload.alive === true) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b5f2756cd601c5fa1d91d84c",`首版不允许复活已死亡角色:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(definition.key)))
  if (!before.alive && (effect.payload.present === true || effect.payload.locationKey != null)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_039590219da33b0121291363",`已死亡角色不能重新出现或移动:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(definition.key)))

  const killing = before.alive && effect.payload.alive === false
  if (killing) {
    if (definition.mortalityPolicy === 'protected') fail(((sfDetailP05)=>new SfProjectCopyText("/source_d4a15310a24387ebea1d2536",`不能杀死受保护Actor:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(definition.key)))
    if (definition.mortalityPolicy === 'story-only' && cause !== 'story') fail(((sfDetailP06)=>new SfProjectCopyText("/source_78cdc356f82c2e616bf56b67",`Actor只允许由正式剧情结果致死:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(definition.key)))
    if (definition.mortalityPolicy === 'mortal' && !['player-attack', 'story', 'random-event', 'legacy-system'].includes(cause)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_95c4123e0b220c17437587d1",`Actor死亡原因不符合mortal策略:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(definition.key)))
    if (definition.mortalityPolicy === 'despawn-on-resolution') fail(((sfDetailP08)=>new SfProjectCopyText("/source_498a56e358a5491b3e10d394",`临时Actor只能在事件解决时退场，不能写入死亡:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(definition.key)))
  }

  const hidesLivingActor = before.alive && effect.payload.alive !== false && effect.payload.present === false
  if (hidesLivingActor) {
    if (definition.mortalityPolicy === 'protected') fail(((sfDetailP09)=>new SfProjectCopyText("/source_a7483358076a4a3687c54cdb",`受保护Actor不能从运行世界退场:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(definition.key)))
    if (definition.mortalityPolicy === 'despawn-on-resolution' && cause !== 'resolution') fail(((sfDetailP010)=>new SfProjectCopyText("/source_5ff0ba09b9a1cd5c165be3a5",`临时Actor只能由事件解决结果退场:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(definition.key)))
    if (definition.mortalityPolicy !== 'despawn-on-resolution' && !['story', 'random-event', 'legacy-system'].includes(cause)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_68ec812a39c0ba28537646ff",`常驻Actor退场原因无效:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(definition.key)))
  }

  const after = structuredClone(before)
  if (effect.payload.alive != null) after.alive = effect.payload.alive
  if (!after.alive) after.present = false
  else if (effect.payload.present != null) after.present = effect.payload.present
  if (effect.payload.locationKey != null) after.locationKey = effect.payload.locationKey
  return { definition, before: structuredClone(before), after }
}

function currentPeriod(
  modules: TextOpenWorldParsedModulesV1,
  worldMinute: number,
): { key: string; settlementWorldMinute: number } {
  if (!Number.isSafeInteger(worldMinute) || worldMinute < 0) fail(new SfProjectCopyText("/source_1e16c7116b3200ba6a19c1f1",'worldMinute无效'))
  const { minutesPerDay, timePeriods } = modules['time-weather']
  const minuteInDay = worldMinute % minutesPerDay
  const period = timePeriods.find(item => minuteInDay >= item.startMinute && minuteInDay < item.endMinute)
    ?? fail(new SfProjectCopyText("/source_805b258e0d98b2692e2e71c6",'世界时间无法映射到时间段'))
  return {
    key: period.key,
    settlementWorldMinute: Math.floor(worldMinute / minutesPerDay) * minutesPerDay + period.startMinute,
  }
}

function expectedAuthorization(
  modules: TextOpenWorldParsedModulesV1,
  state: TextOpenWorldEffectStateV1,
): TextOpenWorldActorScheduleSettlementAuthorizationV1 {
  const period = currentPeriod(modules, state.time.worldMinute)
  if (state.time.lastActorScheduleSettlementWorldMinute >= period.settlementWorldMinute) fail(new SfProjectCopyText("/source_2515b48f85165e38fd142864",'当前角色日程时间段已经结算'))
  const changes = modules.actors.schedules.flatMap(schedule => {
    const runtime = state.actors[schedule.actorKey] ?? fail(((sfDetailP012)=>new SfProjectCopyText("/source_e028dacbe3cd635384773640",`角色运行状态不存在:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(schedule.actorKey)))
    const entry = schedule.entries.find(item => item.timePeriodKey === period.key) ?? fail(((sfDetailP013,sfDetailP1)=>new SfProjectCopyText("/source_eea1f697017acbca7fde98ea",`角色日程缺少当前时间段:${sfDetailP013}:${sfDetailP1}`,{p0:sfDetailP013,p1:sfDetailP1}))(sfCopyParameter(schedule.key),sfCopyParameter(period.key)))
    if (!runtime.alive || !runtime.present || (runtime.locationKey === entry.locationKey && runtime.scheduleState === entry.activity)) return []
    return [{
      actorKey: schedule.actorKey,
      fromLocationKey: runtime.locationKey,
      toLocationKey: entry.locationKey,
      fromScheduleState: runtime.scheduleState,
      toScheduleState: entry.activity,
    }]
  }).sort((left, right) => left.actorKey.localeCompare(right.actorKey))
  return {
    kind: 'actor-schedule-settlement',
    worldMinute: state.time.worldMinute,
    fromSettlementWorldMinute: state.time.lastActorScheduleSettlementWorldMinute,
    toSettlementWorldMinute: period.settlementWorldMinute,
    timePeriodKey: period.key,
    changes,
  }
}

export interface TextOpenWorldProjectedActorV1 {
  key: string
  name: string
  tier: 'mainline' | 'significant' | 'resident' | 'transient'
  factionKey: string | null
  locationKey: string
  activity: string
  attitude: 'bad' | 'neutral' | 'good'
  greetingTone: string
  optionalInteractionPolicy: 'available' | 'may-refuse'
  buyPriceMultiplier: number
  sellPriceMultiplier: number
  portrayal: string | null
  availableServices: Array<{ key: string; title: string }>
}

export function projectTextOpenWorldActorsV1(input: {
  runtimePackage: TextOpenWorldRuntimePackageV1 | string | unknown
  state: TextOpenWorldEffectStateV1
  parsedModules?: TextOpenWorldParsedModulesV1
  attitudeByActorKey?: Record<string, 'bad' | 'neutral' | 'good'>
  locationKey?: string
}): TextOpenWorldProjectedActorV1[] {
  const modules = input.parsedModules ?? parseTextOpenWorldModulesV1(input.runtimePackage)
  const locationKey = input.locationKey ?? input.state.map.currentLocationKey
  const period = currentPeriod(modules, input.state.time.worldMinute)
  const scheduleSettlementCurrent = modules.actions.version < 6
    || input.state.time.lastActorScheduleSettlementWorldMinute >= period.settlementWorldMinute
  return modules.actors.actors.flatMap(actor => {
    const runtime = input.state.actors[actor.key]
    if (!runtime?.alive || !runtime.present || runtime.locationKey !== locationKey) return []
    const schedule = modules.actors.schedules.find(item => item.key === actor.scheduleKey)
    const entry = schedule?.entries.find(item => item.timePeriodKey === period.key)
    const scheduleMatches = scheduleSettlementCurrent && (!entry || (
      entry.locationKey === runtime.locationKey && entry.activity === runtime.scheduleState
    ))
    const availableServiceKeys = modules.actions.version < 6
      ? actor.serviceKeys
      : schedule
        ? scheduleMatches ? entry?.availableServiceKeys ?? [] : []
        : actor.serviceKeys
    const availableServices = availableServiceKeys.flatMap(serviceKey => {
      const vendor = modules.economy.vendors.find(item => item.key === serviceKey)
      const takeover = modules.actors.serviceContinuity.find(rule => rule.replacementServiceKey === serviceKey)
      const activated = !takeover || input.state.actors[takeover.ownerActorKey]?.alive === false
      return activated && vendor?.actorKey === actor.key && vendor.locationKey === runtime.locationKey
        ? [{ key: vendor.key, title: vendor.title }]
        : []
    })
    const attitude = input.attitudeByActorKey?.[actor.key] ?? 'neutral'
    const attitudeBand = modules.relationships.attitudeBands.find(item => item.attitude === attitude)!
    return [{
      key: actor.key,
      name: actor.name,
      tier: actor.tier,
      factionKey: actor.factionKey,
      locationKey: runtime.locationKey,
      activity: runtime.scheduleState,
      attitude,
      greetingTone: attitudeBand.greetingTone,
      optionalInteractionPolicy: actor.tier === 'mainline' ? 'available' : attitudeBand.optionalInteractionPolicy,
      buyPriceMultiplier: attitudeBand.buyPriceMultiplier,
      sellPriceMultiplier: attitudeBand.sellPriceMultiplier,
      portrayal: actor.tier === 'mainline' || actor.tier === 'significant' ? actor.portrayal : null,
      availableServices,
    }]
  })
}

export function createTextOpenWorldActorScheduleCatalogV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
  parsedModules?: TextOpenWorldParsedModulesV1,
) {
  const modules = parsedModules ?? parseTextOpenWorldModulesV1(value)
  return {
    currentPeriod(worldMinute: number) { return currentPeriod(modules, worldMinute) },
    prepare(state: TextOpenWorldEffectStateV1) { return expectedAuthorization(modules, state) },
    assertAuthorization(input: { state: TextOpenWorldEffectStateV1; authorization: TextOpenWorldActorScheduleSettlementAuthorizationV1 }) {
      const expected = expectedAuthorization(modules, input.state)
      if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(input.authorization)) fail(new SfProjectCopyText("/source_d5fb3a9b49f588140b5e0289",'角色日程结算授权与冻结日程或当前状态不一致'))
    },
  }
}

export type TextOpenWorldActorScheduleCatalogV1 = ReturnType<typeof createTextOpenWorldActorScheduleCatalogV1>

/**
 * Deterministic lifecycle boundary shared by player attacks, story outcomes and
 * regional event resolution. The model may select a frozen Action, but it
 * cannot override mortality policy or revive a dead actor in prose.
 */
export function createTextOpenWorldActorLifecycleCatalogV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
  parsedModules?: TextOpenWorldParsedModulesV1,
) {
  const modules = parsedModules ?? parseTextOpenWorldModulesV1(value)
  return {
    preview(input: { state: TextOpenWorldEffectStateV1; effect: ActorStateEffect }) {
      return expectedActorState(modules, input.state, input.effect)
    },
  }
}

export type TextOpenWorldActorLifecycleCatalogV1 = ReturnType<typeof createTextOpenWorldActorLifecycleCatalogV1>
