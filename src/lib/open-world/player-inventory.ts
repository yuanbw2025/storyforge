import { actionReasonText } from './action-reason'
import type { LangCode } from "../../i18n/catalog"
import { formatProjectCopyText as sfPlayerText } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldActionAvailabilityV1,
  TextOpenWorldActionUnavailableCodeV1,
  TextOpenWorldDerivedPlayerStatKeyV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldSessionProjectionV1,
} from '../types'
import { createTextOpenWorldActionRegistryV1 } from './action-registry'
import {
  deriveTextOpenWorldEquippedItemKeysV1,
  deriveTextOpenWorldInventoryQuantitiesV1,
  deriveTextOpenWorldRemovableInventoryQuantitiesV1,
} from './inventory'
import { parseTextOpenWorldModulesV1 } from './modules'
import { deriveTextOpenWorldPlayerStatsFromModulesV1 } from './player-stats'
import {
  deriveTextOpenWorldContextsV1,
  parseTextOpenWorldSessionProjectionV1,
} from './session-projection'

export type TextOpenWorldPlayerInventoryCategoryV1 =
  | 'equipment' | 'consumable' | 'material' | 'quest' | 'misc'

export type TextOpenWorldPlayerEquipmentSlotV1 = 'weapon' | 'armor' | 'accessory'

export interface TextOpenWorldPlayerInventoryPublicReasonV1 {
  code: TextOpenWorldActionUnavailableCodeV1
  message: string
}

/** Stable keys are confined to this submission-only object and must not be rendered. */
export interface TextOpenWorldPlayerInventoryActionV1 {
  actionKey: string
  targetKey: string
  label: string
  description: string
  available: boolean
  confirmationPolicy: 'never' | 'high-risk' | 'always'
  confirmationRequired: boolean
  unavailableReasons: TextOpenWorldPlayerInventoryPublicReasonV1[]
}

export interface TextOpenWorldPlayerInventoryModifierV1 {
  semantic: TextOpenWorldDerivedPlayerStatKeyV1
  label: string
  value: number
  displayValue: string
}

export interface TextOpenWorldPlayerInventoryItemV1 {
  /** Submission target and stable UI identity; never display this internal key to the player. */
  operationTargetKey: string
  title: string
  description: string
  tags: string[]
  category: {
    kind: TextOpenWorldPlayerInventoryCategoryV1
    label: string
  }
  quantity: number
  equippedQuantity: number
  /** Units that a governed remove-item operation may consume without touching equipped instances. */
  removableQuantity: number
  equippedSlot: { semantic: TextOpenWorldPlayerEquipmentSlotV1; label: string } | null
  critical: boolean
  unique: boolean
  baseValue: { label: string; amount: number }
  sourceSummary: string
  statModifiers: TextOpenWorldPlayerInventoryModifierV1[]
  protectionMessages: string[]
  actions: {
    use: TextOpenWorldPlayerInventoryActionV1 | null
    equip: TextOpenWorldPlayerInventoryActionV1 | null
    unequip: TextOpenWorldPlayerInventoryActionV1 | null
    drop: TextOpenWorldPlayerInventoryActionV1 | null
  }
  salePolicy: {
    sellable: boolean
    protected: boolean
    requiresMerchant: boolean
    message: string
  }
}

export interface TextOpenWorldPlayerEquipmentStatComparisonV1 {
  semantic: TextOpenWorldDerivedPlayerStatKeyV1
  label: string
  before: number
  after: number
  delta: number
  displayBefore: string
  displayAfter: string
  displayDelta: string
  direction: 'increase' | 'decrease' | 'unchanged'
}

export interface TextOpenWorldPlayerEquipmentChangePreviewV1 {
  stats: TextOpenWorldPlayerEquipmentStatComparisonV1[]
  resourceAdjustmentMessages: string[]
}

export interface TextOpenWorldPlayerEquipmentCandidateV1 {
  /** Submission target and stable UI identity; never display this internal key to the player. */
  operationTargetKey: string
  title: string
  quantity: number
  removableQuantity: number
  equipAction: TextOpenWorldPlayerInventoryActionV1 | null
  preview: TextOpenWorldPlayerEquipmentChangePreviewV1
}

export interface TextOpenWorldPlayerEquipmentSlotProjectionV1 {
  semantic: TextOpenWorldPlayerEquipmentSlotV1
  label: string
  current: {
    /** Submission target and stable UI identity; never display this internal key to the player. */
    operationTargetKey: string
    title: string
    unequipAction: TextOpenWorldPlayerInventoryActionV1 | null
    preview: TextOpenWorldPlayerEquipmentChangePreviewV1
  } | null
  candidates: TextOpenWorldPlayerEquipmentCandidateV1[]
}

export interface TextOpenWorldPlayerInventoryProjectionV1 {
  summary: {
    currency: { label: string; amount: number }
    distinctItemCount: number
    totalQuantity: number
    equippedSlotCount: number
    totalSlotCount: number
  }
  categories: Array<{
    kind: TextOpenWorldPlayerInventoryCategoryV1
    label: string
    distinctItemCount: number
    totalQuantity: number
  }>
  items: TextOpenWorldPlayerInventoryItemV1[]
  equipmentSlots: TextOpenWorldPlayerEquipmentSlotProjectionV1[]
}

type Item = TextOpenWorldParsedModulesV1['items']['items'][number]
type Stats = ReturnType<typeof deriveTextOpenWorldPlayerStatsFromModulesV1>
type Slots = Record<TextOpenWorldPlayerEquipmentSlotV1, string | null>

const CATEGORY_ORDER: TextOpenWorldPlayerInventoryCategoryV1[] = [
  'equipment',
  'consumable',
  'material',
  'quest',
  'misc',
]

function CATEGORY_LABELS(locale?: LangCode): Record<TextOpenWorldPlayerInventoryCategoryV1, string> {
  return {
  equipment: sfPlayerText(locale,"/source_144a327039fee815aaee2481",'装备'),
  consumable: sfPlayerText(locale,"/source_31080e04777a024f35b41ff6",'消耗品'),
  material: sfPlayerText(locale,"/source_52bb423ed41a2837b89c1286",'材料'),
  quest: sfPlayerText(locale,"/source_63ca26c86eb399e7cb49b2a8",'任务物品'),
  misc: sfPlayerText(locale,"/source_a49c2b845353beef18d2328c",'其他'),
}
}

const STAT_ORDER: TextOpenWorldDerivedPlayerStatKeyV1[] = [
  'maximumHealth',
  'attack',
  'defense',
  'criticalChance',
  'initiative',
  'maximumSkillResource',
]

function STAT_LABELS(locale?: LangCode): Record<TextOpenWorldDerivedPlayerStatKeyV1, string> {
  return {
  maximumHealth: sfPlayerText(locale,"/source_e94c9ea1308e89cbf34f3816",'最大生命'),
  attack: sfPlayerText(locale,"/source_8226ca02ff365b0793dc16f8",'攻击'),
  defense: sfPlayerText(locale,"/source_75ba7a572706c98eaf57aab1",'防御'),
  criticalChance: sfPlayerText(locale,"/source_d4b0baf9557a144096efeb17",'暴击率'),
  initiative: sfPlayerText(locale,"/source_b6d56b94f7bc6a6ee044acb9",'先手'),
  maximumSkillResource: sfPlayerText(locale,"/source_cb5bafdf1c94e6b0490a3c76",'技能资源上限'),
}
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}

function displayNumber(value: number, percentage: boolean): string {
  if (!percentage) return String(value)
  return `${Math.round(value * 10_000) / 100}%`
}

function displayDelta(value: number, percentage: boolean): string {
  const rendered = displayNumber(Math.abs(value), percentage)
  return value > 0 ? `+${rendered}` : value < 0 ? `-${rendered}` : rendered
}

function actionForItem(
  availability: TextOpenWorldActionAvailabilityV1 | undefined,
  itemKey: string,
  extraReasons: TextOpenWorldPlayerInventoryPublicReasonV1[] = [], locale?: LangCode
): TextOpenWorldPlayerInventoryActionV1 | null {
  if (!availability) return null
  const rawReasons = [
    ...availability.unavailableReasons.map(reason => ({ code: reason.code, message: actionReasonText(reason, locale) })),
    ...extraReasons,
  ]
  const preferredCodes = new Set(extraReasons.map(reason => reason.code))
  const unavailableReasons = rawReasons.filter((reason, index) => {
    if (preferredCodes.has(reason.code) && !extraReasons.includes(reason)) return false
    if (reason.code === 'no-valid-target' && rawReasons.some(candidate => candidate.code === 'item-unavailable')) return false
    return rawReasons.findIndex(candidate => candidate.code === reason.code && candidate.message === reason.message) === index
  })
  const targetAvailable = availability.validTargetKeys.includes(itemKey)
  if (!targetAvailable
    && !unavailableReasons.some(reason => reason.code === 'no-valid-target' || reason.code === 'item-unavailable')) {
    unavailableReasons.push({ code: 'no-valid-target', message: sfPlayerText(locale,"/source_5775da6371b6792e3f5396fb",'当前没有可作用的该物品。') })
  }
  return {
    actionKey: availability.action.key,
    targetKey: itemKey,
    label: availability.action.label,
    description: availability.action.description,
    available: availability.available && targetAvailable && unavailableReasons.length === 0,
    confirmationPolicy: availability.action.confirmationPolicy,
    confirmationRequired: availability.confirmationRequired,
    unavailableReasons,
  }
}

function equipmentCountByItemKey(
  inventory: TextOpenWorldSessionProjectionV1['state']['inventory'],
): Record<string, number> {
  const result: Record<string, number> = {}
  Object.values(inventory.equippedItemInstanceIdBySlot).forEach(instanceId => {
    if (instanceId == null) return
    const itemKey = inventory.itemInstances[instanceId]!.itemKey
    result[itemKey] = (result[itemKey] ?? 0) + 1
  })
  return result
}

function statModifiers(item: Item, locale?: LangCode): TextOpenWorldPlayerInventoryModifierV1[] {
  const modifierByStat: Partial<Record<TextOpenWorldDerivedPlayerStatKeyV1, number>> = {
    maximumHealth: item.statModifiers.maximumHealth,
    attack: item.statModifiers.attack,
    defense: item.statModifiers.defense,
    criticalChance: item.statModifiers.criticalChance,
    initiative: item.statModifiers.initiative,
    maximumSkillResource: item.statModifiers.skillResource,
  }
  return STAT_ORDER.flatMap(semantic => {
    const value = modifierByStat[semantic]
    if (value == null) return []
    return [{
      semantic,
      label: STAT_LABELS(locale)[semantic],
      value,
      displayValue: displayDelta(value, semantic === 'criticalChance'),
    }]
  })
}

function comparison(before: Stats, after: Stats, locale?: LangCode): TextOpenWorldPlayerEquipmentStatComparisonV1[] {
  return STAT_ORDER.map(semantic => {
    const beforeValue = before[semantic]
    const afterValue = after[semantic]
    const delta = afterValue - beforeValue
    const percentage = semantic === 'criticalChance'
    return {
      semantic,
      label: STAT_LABELS(locale)[semantic],
      before: beforeValue,
      after: afterValue,
      delta,
      displayBefore: displayNumber(beforeValue, percentage),
      displayAfter: displayNumber(afterValue, percentage),
      displayDelta: displayDelta(delta, percentage),
      direction: delta > 0 ? 'increase' : delta < 0 ? 'decrease' : 'unchanged',
    }
  })
}

function projectedResourceValue(current: number, afterMaximum: number): number {
  return Math.min(current, afterMaximum)
}

function changePreview(input: {
  projection: TextOpenWorldSessionProjectionV1
  modules: TextOpenWorldParsedModulesV1
  before: Stats
  slots: Slots
}, locale?: LangCode): TextOpenWorldPlayerEquipmentChangePreviewV1 {
  const after = deriveTextOpenWorldPlayerStatsFromModulesV1({
    modules: input.modules,
    level: input.projection.state.player.level,
    attributes: input.projection.state.player.attributes,
    equippedItemKeyBySlot: input.slots,
  })
  const health = projectedResourceValue(
    input.projection.state.player.health,
    after.maximumHealth,
  )
  const skillResource = projectedResourceValue(
    input.projection.state.player.skillResource,
    after.maximumSkillResource,
  )
  const resourceAdjustmentMessages: string[] = []
  if (health !== input.projection.state.player.health) {
    resourceAdjustmentMessages.push(((sfViewP0,sfViewP1)=>sfPlayerText(locale,"/source_73f9f44468dcc8963e7e0dfd",`当前生命将由${sfViewP0}调整为${sfViewP1}。`,{p0:sfViewP0,p1:sfViewP1}))(`${(input.projection.state.player.health)}`,`${(health)}`))
  }
  if (skillResource !== input.projection.state.player.skillResource) {
    resourceAdjustmentMessages.push(((sfViewP0,sfViewP1)=>sfPlayerText(locale,"/source_70554892380d56c3a0e6c10f",`当前技能资源将由${sfViewP0}调整为${sfViewP1}。`,{p0:sfViewP0,p1:sfViewP1}))(`${(input.projection.state.player.skillResource)}`,`${(skillResource)}`))
  }
  return { stats: comparison(input.before, after, locale), resourceAdjustmentMessages }
}

/**
 * Disclosure-safe inventory/equipment screen projection.
 *
 * Definitions and action/effect bindings are inspected only inside this pure
 * projector. The returned DTO exposes player-facing copy and the minimum
 * stable submission keys required to execute governed Actions.
 */
export function projectTextOpenWorldPlayerInventoryV1(
  value: TextOpenWorldSessionProjectionV1 | unknown, locale?: LangCode
): TextOpenWorldPlayerInventoryProjectionV1 {
  const projection = parseTextOpenWorldSessionProjectionV1(value)
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const contexts = deriveTextOpenWorldContextsV1(projection)
  const quantities = deriveTextOpenWorldInventoryQuantitiesV1(modules, projection.state.inventory)
  const removableQuantities = deriveTextOpenWorldRemovableInventoryQuantitiesV1(modules, projection.state.inventory)
  const equippedBySlot = deriveTextOpenWorldEquippedItemKeysV1(modules, projection.state.inventory)
  const equippedCounts = equipmentCountByItemKey(projection.state.inventory)
  const projectedActions = createTextOpenWorldActionRegistryV1(projection.runtimePackage)
    .project(contexts.action)
  const actionByKey = new Map(projectedActions.map(action => [action.action.key, action]))
  const effectByKey = new Map(modules.actions.effects.map(effect => [effect.key, effect]))
  const dropActionByItemKey = new Map<string, TextOpenWorldActionAvailabilityV1>()
  projectedActions.filter(projected => projected.action.category === 'drop').forEach(projected => {
    const removals = projected.action.costEffectKeys
      .map(effectKey => effectByKey.get(effectKey))
      .filter(effect => effect?.operation === 'remove-item' && effect.payload.reason === 'drop')
    if (removals.length === 1 && removals[0]?.operation === 'remove-item') {
      dropActionByItemKey.set(removals[0].payload.itemKey, projected)
    }
  })
  const slotLabelByKey = new Map(modules.items.equipmentSlots.map(slot => [slot.key, slot.label]))
  const initialItemKeys = new Set(modules.actors.player.build.startingItemKeys)

  const items = modules.items.items.flatMap(item => {
    const quantity = quantities[item.key] ?? 0
    if (quantity <= 0) return []
    const equippedQuantity = equippedCounts[item.key] ?? 0
    const physicallyUnequipped = removableQuantities[item.key] ?? 0
    const removableQuantity = item.critical ? 0 : physicallyUnequipped
    const dropExtraReasons: TextOpenWorldPlayerInventoryPublicReasonV1[] = []
    if (item.critical) dropExtraReasons.push({ code: 'item-unavailable', message: sfPlayerText(locale,"/source_c66a7e165a1faf1dcb66e0ef",'关键物品受到保护，不能丢弃。') })
    else if (!item.droppable) dropExtraReasons.push({ code: 'item-unavailable', message: sfPlayerText(locale,"/source_437820cfc1fce9257ab6c1ed",'此物品不能丢弃。') })
    else if (removableQuantity === 0) dropExtraReasons.push({ code: 'item-unavailable', message: sfPlayerText(locale,"/source_ec9fb81776e62e76b9c7fbe4",'当前没有可丢弃的未装备物品。') })

    const protectionMessages = [
      ...(item.critical ? [sfPlayerText(locale,"/source_0301eb662d1134ea155e1827",'关键物品受到保护，不能丢弃、出售或作为材料消耗。')] : []),
      ...(!item.critical && !item.droppable ? [sfPlayerText(locale,"/source_437820cfc1fce9257ab6c1ed",'此物品不能丢弃。')] : []),
      ...(!item.critical && !item.sellable ? [sfPlayerText(locale,"/source_1b9d14061c40ce497b12ef45",'此物品不能出售。')] : []),
    ]
    const catalogSellable = item.sellable && !item.critical
    const sellable = catalogSellable && removableQuantity > 0
    const itemProjection: TextOpenWorldPlayerInventoryItemV1 = {
      operationTargetKey: item.key,
      title: item.title,
      description: item.description,
      tags: [...item.tags],
      category: { kind: item.kind, label: CATEGORY_LABELS(locale)[item.kind] },
      quantity,
      equippedQuantity,
      removableQuantity,
      equippedSlot: item.equipmentSlotKey && equippedBySlot[item.equipmentSlotKey] === item.key
        ? { semantic: item.equipmentSlotKey, label: slotLabelByKey.get(item.equipmentSlotKey)! }
        : null,
      critical: item.critical,
      unique: item.unique,
      baseValue: { label: sfPlayerText(locale,"/source_1115f9ee8637b3339186f152",'基础价值'), amount: item.baseValue },
      sourceSummary: initialItemKeys.has(item.key) ? sfPlayerText(locale,"/source_8321ac0b4c43d659acae2746",'初始配置包含此物品。') : sfPlayerText(locale,"/source_8e4e8d7d4007817e2e5ef679",'冒险途中获得。'),
      statModifiers: statModifiers(item, locale),
      protectionMessages,
      actions: {
        use: item.useActionKey ? actionForItem(actionByKey.get(item.useActionKey), item.key, undefined, locale) : null,
        equip: item.equipActionKey ? actionForItem(actionByKey.get(item.equipActionKey), item.key, undefined, locale) : null,
        unequip: item.unequipActionKey ? actionForItem(actionByKey.get(item.unequipActionKey), item.key, undefined, locale) : null,
        drop: actionForItem(dropActionByItemKey.get(item.key), item.key, dropExtraReasons, locale),
      },
      salePolicy: sellable
        ? {
            sellable: true,
            protected: false,
            requiresMerchant: true,
            message: sfPlayerText(locale,"/source_cb69aa859f2fad0b39cc87f9",'需前往商店交易，实际售价以商店结算为准。'),
          }
        : catalogSellable
          ? {
              sellable: false,
              protected: false,
              requiresMerchant: true,
              message: sfPlayerText(locale,"/source_1c84a4cbf3c7af8c9e1ab9ea",'当前没有可出售的未装备物品；请先卸下装备，再前往商店交易。'),
            }
        : {
            sellable: false,
            protected: item.critical || !item.sellable,
            requiresMerchant: false,
            message: item.critical ? sfPlayerText(locale,"/source_717d85add4802b1d2df21656",'关键物品受到保护，不能出售。') : sfPlayerText(locale,"/source_1b9d14061c40ce497b12ef45",'此物品不能出售。'),
          },
    }
    return [itemProjection]
  }).sort((left, right) => (
    CATEGORY_ORDER.indexOf(left.category.kind) - CATEGORY_ORDER.indexOf(right.category.kind)
      || compareText(left.title, right.title)
      || compareText(left.operationTargetKey, right.operationTargetKey)
  ))

  const itemByOperationTargetKey = new Map(items.map(item => [item.operationTargetKey, item]))
  const currentStats = contexts.playerStats
  const equipmentSlots = modules.items.equipmentSlots.map(slot => {
    const currentItemKey = equippedBySlot[slot.key]
    const currentItem = currentItemKey ? itemByOperationTargetKey.get(currentItemKey) ?? null : null
    const candidates = items
      .filter(item => item.category.kind === 'equipment'
        && modules.items.items.find(definition => definition.key === item.operationTargetKey)?.equipmentSlotKey === slot.key
        && item.operationTargetKey !== currentItemKey)
      .map(item => ({
        operationTargetKey: item.operationTargetKey,
        title: item.title,
        quantity: item.quantity,
        removableQuantity: item.removableQuantity,
        equipAction: item.actions.equip,
        preview: changePreview({
          projection,
          modules,
          before: currentStats,
          slots: { ...equippedBySlot, [slot.key]: item.operationTargetKey },
        }, locale),
      }))
    return {
      semantic: slot.key,
      label: slot.label,
      current: currentItem ? {
        operationTargetKey: currentItem.operationTargetKey,
        title: currentItem.title,
        unequipAction: currentItem.actions.unequip,
        preview: changePreview({
          projection,
          modules,
          before: currentStats,
          slots: { ...equippedBySlot, [slot.key]: null },
        }, locale),
      } : null,
      candidates,
    }
  })

  const categories = CATEGORY_ORDER.map(kind => {
    const matching = items.filter(item => item.category.kind === kind)
    return {
      kind,
      label: CATEGORY_LABELS(locale)[kind],
      distinctItemCount: matching.length,
      totalQuantity: matching.reduce((sum, item) => sum + item.quantity, 0),
    }
  })

  return {
    summary: {
      currency: { label: modules.economy.currency.label, amount: projection.state.inventory.currency },
      distinctItemCount: items.length,
      totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
      equippedSlotCount: Object.values(equippedBySlot).filter(itemKey => itemKey != null).length,
      totalSlotCount: modules.items.equipmentSlots.length,
    },
    categories,
    items,
    equipmentSlots,
  }
}
