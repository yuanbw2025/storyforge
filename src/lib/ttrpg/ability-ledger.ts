import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value.js"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value.js"
import type {
  TtrpgAbilityDefinitionV2,
  TtrpgAbilityRuntimeStateV2,
  TtrpgResetTriggerV2,
  TtrpgUsagePoolStateV2,
  RulePackV1,
} from '../types/ttrpg-product.js'

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const RESET_TRIGGERS = new Set<TtrpgResetTriggerV2>([
  'turn', 'round', 'scene', 'short-rest', 'long-rest', 'session', 'milestone', 'manual-gm',
])

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_3c1bcacf1d174033b897550d", `[ttrpg-ability] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function key(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string') fail(((sfDetailP0)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP0} 必须是字符串`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  const result = value.trim()
  if (!KEY.test(result)) fail(((sfDetailP02)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP02} 无效`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return result
}

export function ttrpgAbilityStateKeyV2(actorInstanceId: string, abilityKey: string): string {
  return `${key(actorInstanceId, 'actorInstanceId')}::${key(abilityKey, 'abilityKey')}`
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return Number(value)
}

function nullableInteger(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number | null {
  return value == null ? null : integer(value, label, minimum, maximum)
}

function nullableKey(value: unknown, label: string | SfProjectCopyFragment): string | null {
  return value == null ? null : key(value, label)
}

export function parseTtrpgAbilityDefinitionV2(value: unknown): TtrpgAbilityDefinitionV2 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_b018a77f3c18507cdd78d666",'能力定义必须是对象'))
  const row = value as Record<string, unknown>
  if (Object.keys(row).sort().join(',') !== 'abilityKey,actionDefinitionKey,usage') fail(new SfProjectCopyText("/source_3407bcfbf1cd042dedcca74f",'能力定义字段不精确'))
  if (!row.usage || typeof row.usage !== 'object' || Array.isArray(row.usage)) fail(new SfProjectCopyText("/source_3590879d808182667674db1b",'usage 无效'))
  const usage = row.usage as Record<string, unknown>
  const expected = ['mode', 'maximum', 'resourceKey', 'cost', 'sharedPoolKey', 'cooldownRounds', 'reset']
  if (Object.keys(usage).sort().join(',') !== expected.sort().join(',')) fail(new SfProjectCopyText("/source_33b9d4fac515a35c917404ae",'usage 字段不精确'))
  const mode = String(usage.mode) as TtrpgAbilityDefinitionV2['usage']['mode']
  if (!['unlimited', 'charges', 'resource-cost', 'cooldown', 'shared-pool'].includes(mode)) fail(new SfProjectCopyText("/source_fda26368868eb2b70d5fc50d",'usage.mode 无效'))
  const maximum = nullableInteger(usage.maximum, 'usage.maximum', 1, 100_000)
  const resourceKey = nullableKey(usage.resourceKey, 'usage.resourceKey')
  const cost = nullableInteger(usage.cost, 'usage.cost', 1, 100_000)
  const sharedPoolKey = nullableKey(usage.sharedPoolKey, 'usage.sharedPoolKey')
  const cooldownRounds = nullableInteger(usage.cooldownRounds, 'usage.cooldownRounds', 1, 100_000)
  if (!Array.isArray(usage.reset) || usage.reset.length > 8) fail(new SfProjectCopyText("/source_a0ddf55ceb7424c17df59d45",'usage.reset 无效'))
  const reset = usage.reset.map((trigger, index) => {
    if (!RESET_TRIGGERS.has(trigger as TtrpgResetTriggerV2)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_d221d952a0ee44dab3ab99e8",`usage.reset[${sfDetailP04}] 无效`,{p0:sfDetailP04}))(sfCopyParameter(index)))
    return trigger as TtrpgResetTriggerV2
  })
  if (new Set(reset).size !== reset.length) fail(new SfProjectCopyText("/source_3aa4556ae5446a785d96d2df",'usage.reset 不允许重复'))
  if ((mode === 'charges' && maximum == null)
    || (mode === 'resource-cost' && (resourceKey == null || cost == null))
    || (mode === 'shared-pool' && (sharedPoolKey == null || cost == null))
    || (mode === 'cooldown' && cooldownRounds == null)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_c5c8a8143d83e3f4d635a7cf",`usage.${sfDetailP05} 缺少必要配置`,{p0:sfDetailP05}))(sfCopyParameter(mode)))
  if (mode === 'unlimited' && [maximum, resourceKey, cost, sharedPoolKey, cooldownRounds].some(item => item != null)) {
    fail(new SfProjectCopyText("/source_af6831d96dec5ad7f952aabf",'unlimited 不接受次数、资源、共享池或冷却配置'))
  }
  return {
    abilityKey: key(row.abilityKey, 'abilityKey'),
    actionDefinitionKey: key(row.actionDefinitionKey, 'actionDefinitionKey'),
    usage: { mode, maximum, resourceKey, cost, sharedPoolKey, cooldownRounds, reset },
  }
}

export function createTtrpgAbilityRuntimeStateV2(input: {
  actorInstanceId: string
  definition: TtrpgAbilityDefinitionV2
}): TtrpgAbilityRuntimeStateV2 {
  const definition = parseTtrpgAbilityDefinitionV2(input.definition)
  return {
    actorInstanceId: key(input.actorInstanceId, 'actorInstanceId'),
    abilityKey: definition.abilityKey,
    remainingUses: definition.usage.mode === 'charges' ? definition.usage.maximum : null,
    cooldownUntilRound: null,
    disabledReasons: [],
    lastUsedEventId: null,
  }
}

export function parseTtrpgAbilityRuntimeStateV2(value: unknown): TtrpgAbilityRuntimeStateV2 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_9ec502f9d151cf17f5a69037",'能力运行状态必须是对象'))
  const row = value as Record<string, unknown>
  const expected = ['actorInstanceId', 'abilityKey', 'remainingUses', 'cooldownUntilRound', 'disabledReasons', 'lastUsedEventId']
  if (Object.keys(row).sort().join(',') !== expected.sort().join(',')) fail(new SfProjectCopyText("/source_3fcca91e87e67a2f2be9c72e",'能力运行状态字段不精确'))
  if (!Array.isArray(row.disabledReasons) || row.disabledReasons.length > 100) fail(new SfProjectCopyText("/source_f03d1cd22f65d2afc7e4881e",'disabledReasons 无效'))
  const disabledReasons = row.disabledReasons.map((reason, index) => key(reason, `disabledReasons[${index}]`))
  if (new Set(disabledReasons).size !== disabledReasons.length) fail(new SfProjectCopyText("/source_f2715943d4ea0931a6c272a5",'disabledReasons 不允许重复'))
  return {
    actorInstanceId: key(row.actorInstanceId, 'actorInstanceId'),
    abilityKey: key(row.abilityKey, 'abilityKey'),
    remainingUses: nullableInteger(row.remainingUses, 'remainingUses', 0, 100_000),
    cooldownUntilRound: nullableInteger(row.cooldownUntilRound, 'cooldownUntilRound', 0, Number.MAX_SAFE_INTEGER),
    disabledReasons,
    lastUsedEventId: nullableKey(row.lastUsedEventId, 'lastUsedEventId'),
  }
}

export function parseTtrpgUsagePoolStateV2(value: unknown): TtrpgUsagePoolStateV2 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_f1497c4784c1085803169c09",'共享次数池必须是对象'))
  const row = value as Record<string, unknown>
  if (Object.keys(row).sort().join(',') !== 'lastChangedEventId,maximum,poolKey,remaining') fail(new SfProjectCopyText("/source_dae259845f89900a583e69a6",'共享次数池字段不精确'))
  const maximum = integer(row.maximum, 'maximum', 1, 100_000)
  const remaining = integer(row.remaining, 'remaining', 0, maximum)
  return {
    poolKey: key(row.poolKey, 'poolKey'), maximum, remaining,
    lastChangedEventId: nullableKey(row.lastChangedEventId, 'lastChangedEventId'),
  }
}

/** Open releases declare each pool maximum; legacy packs retain their existing policy. */
export function createTtrpgOpenUsagePoolsV1(actions: readonly RulePackV1['actions'][number][]): Record<string, TtrpgUsagePoolStateV2> {
  const pools: Record<string, TtrpgUsagePoolStateV2> = {}
  const resetPolicies = new Map<string, string>()
  for (const action of actions) {
    const usage = action.usage
    if (usage.mode !== 'shared-pool') continue
    if (usage.maximum === null || usage.sharedPoolKey === null || usage.cost === null || usage.cost > usage.maximum) {
      fail(new SfProjectCopyText("/source_5d813137af7b0c32e81ab9e1",'open 共享次数池必须声明可支付的冻结 maximum/cost'))
    }
    const reset = [...usage.reset].sort().join(',')
    const previous = pools[usage.sharedPoolKey]
    if (previous && (previous.maximum !== usage.maximum || resetPolicies.get(usage.sharedPoolKey) !== reset)) {
      fail(new SfProjectCopyText("/source_3b246feff2f4fe30d5ee2c9e",'同一 open 共享次数池的 maximum/reset 必须一致'))
    }
    pools[usage.sharedPoolKey] = { poolKey: usage.sharedPoolKey, maximum: usage.maximum,
      remaining: usage.maximum, lastChangedEventId: null }
    resetPolicies.set(usage.sharedPoolKey, reset)
  }
  return pools
}

export function consumeTtrpgAbilityV2(input: {
  definition: TtrpgAbilityDefinitionV2
  state: TtrpgAbilityRuntimeStateV2
  eventId: string
  currentRound: number
  resourceCurrent?: number | null
  sharedPool?: TtrpgUsagePoolStateV2 | null
}): {
  state: TtrpgAbilityRuntimeStateV2
  sharedPool: TtrpgUsagePoolStateV2 | null
  resourceDelta: number
  replayed: boolean
} {
  const definition = parseTtrpgAbilityDefinitionV2(input.definition)
  const eventId = key(input.eventId, 'eventId')
  const currentRound = integer(input.currentRound, 'currentRound', 0, Number.MAX_SAFE_INTEGER)
  const current = parseTtrpgAbilityRuntimeStateV2(input.state)
  const currentSharedPool = input.sharedPool == null ? null : parseTtrpgUsagePoolStateV2(input.sharedPool)
  if (current.abilityKey !== definition.abilityKey) fail(new SfProjectCopyText("/source_43463878766c2f7f2e04b941",'能力运行状态身份不匹配'))
  if (current.lastUsedEventId === eventId) {
    return { state: current, sharedPool: currentSharedPool, resourceDelta: 0, replayed: true }
  }
  if (current.disabledReasons.length) fail(((sfDetailP06)=>new SfProjectCopyText("/source_4f7e3595d4bfdbc8b44b7bbe",`能力已禁用:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(current.disabledReasons.join(','))))
  const state = structuredClone(current)
  const sharedPool = currentSharedPool
  let resourceDelta = 0
  if (definition.usage.mode === 'charges') {
    if (state.remainingUses == null || state.remainingUses < 1) fail(new SfProjectCopyText("/source_fd8ad53f62e131c173693e3f",'能力次数已经耗尽'))
    state.remainingUses -= 1
  } else if (definition.usage.mode === 'resource-cost') {
    const cost = definition.usage.cost!
    if (!Number.isFinite(input.resourceCurrent) || Number(input.resourceCurrent) < cost) fail(new SfProjectCopyText("/source_58386f0cf63cb339007d94a3",'能力所需资源不足'))
    resourceDelta = -cost
  } else if (definition.usage.mode === 'shared-pool') {
    const cost = definition.usage.cost!
    if (!sharedPool || sharedPool.poolKey !== definition.usage.sharedPoolKey || sharedPool.remaining < cost) {
      fail(new SfProjectCopyText("/source_8549f2f28da4c49ad053b0d4",'共享次数池不足或身份不匹配'))
    }
    sharedPool.remaining -= cost
    sharedPool.lastChangedEventId = eventId
  } else if (definition.usage.mode === 'cooldown') {
    if (state.cooldownUntilRound != null && currentRound < state.cooldownUntilRound) {
      fail(((sfDetailP07)=>new SfProjectCopyText("/source_6f5c4494ab454fb750e3dc20",`能力冷却到第 ${sfDetailP07} 轮`,{p0:sfDetailP07}))(sfCopyParameter(state.cooldownUntilRound)))
    }
    state.cooldownUntilRound = currentRound + definition.usage.cooldownRounds!
  }
  state.lastUsedEventId = eventId
  return { state, sharedPool, resourceDelta, replayed: false }
}

export function resetTtrpgAbilityUsageV2(input: {
  definition: TtrpgAbilityDefinitionV2
  state: TtrpgAbilityRuntimeStateV2
  trigger: TtrpgResetTriggerV2
  eventId: string
}): TtrpgAbilityRuntimeStateV2 {
  const definition = parseTtrpgAbilityDefinitionV2(input.definition)
  const current = parseTtrpgAbilityRuntimeStateV2(input.state)
  if (!definition.usage.reset.includes(input.trigger)) return current
  const state = structuredClone(current)
  if (definition.usage.mode === 'charges') state.remainingUses = definition.usage.maximum
  if (definition.usage.mode === 'cooldown') state.cooldownUntilRound = null
  state.lastUsedEventId = key(input.eventId, 'eventId')
  return state
}
