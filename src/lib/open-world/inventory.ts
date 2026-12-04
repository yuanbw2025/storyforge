import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldEffectStateV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'

type Inventory = TextOpenWorldEffectStateV1['inventory']
type Item = TextOpenWorldParsedModulesV1['items']['items'][number]
type EquipmentSlots = { weapon: string | null; armor: string | null; accessory: string | null }

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_bab8dda73121a51efb42d1f1", `[text-open-world-inventory] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

export function createInitialTextOpenWorldInventoryV1(modules: TextOpenWorldParsedModulesV1): Pick<Inventory, 'stackQuantities' | 'itemInstances'> {
  const stackQuantities: Record<string, number> = {}
  const itemInstances: Inventory['itemInstances'] = {}
  modules.actors.player.build.startingItemKeys.forEach((itemKey, index) => {
    const item = modules.items.items.find(candidate => candidate.key === itemKey) ?? fail(((sfDetailP0)=>new SfProjectCopyText("/source_db6b5dbaeeba9c04d426aa66",`初始物品不存在:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(itemKey)))
    if (item.stackPolicy === 'stacked') stackQuantities[itemKey] = (stackQuantities[itemKey] ?? 0) + 1
    else itemInstances[`instance.initial.${index + 1}.${itemKey}`] = { itemKey, acquiredByClaimKey: 'initial-build', stateTags: ['new'] }
  })
  return { stackQuantities, itemInstances }
}

export function deriveTextOpenWorldInventoryQuantitiesV1(modules: TextOpenWorldParsedModulesV1, inventory: Inventory): Record<string, number> {
  const quantities = structuredClone(inventory.stackQuantities)
  Object.values(inventory.itemInstances).forEach(instance => { quantities[instance.itemKey] = (quantities[instance.itemKey] ?? 0) + 1 })
  for (const item of modules.items.items) if ((quantities[item.key] ?? 0) <= 0) delete quantities[item.key]
  return quantities
}

/**
 * Quantity that can be removed without first changing equipment state.
 *
 * This is deliberately derived from the authoritative inventory projection and
 * never persisted.  Stacked items are always removable; instanced items exclude
 * every instance currently occupying an equipment slot.  Action projection and
 * item UI use the same value so an equipped unique item cannot be advertised as
 * immediately consumable, droppable or sellable and then fail during Effect
 * application.
 */
export function deriveTextOpenWorldRemovableInventoryQuantitiesV1(
  modules: TextOpenWorldParsedModulesV1,
  inventory: Inventory,
): Record<string, number> {
  const equippedInstanceIds = new Set(Object.values(inventory.equippedItemInstanceIdBySlot)
    .filter((value): value is string => value != null))
  const quantities: Record<string, number> = {}
  for (const item of modules.items.items) {
    const quantity = item.stackPolicy === 'stacked'
      ? inventory.stackQuantities[item.key] ?? 0
      : Object.entries(inventory.itemInstances).filter(([instanceId, instance]) => (
          instance.itemKey === item.key && !equippedInstanceIds.has(instanceId)
        )).length
    if (quantity > 0) quantities[item.key] = quantity
  }
  return quantities
}

export function deriveTextOpenWorldEquippedItemKeysV1(modules: TextOpenWorldParsedModulesV1, inventory: Inventory): EquipmentSlots {
  const slots = inventory.equippedItemInstanceIdBySlot
  const actual = Object.keys(slots).sort().join(',')
  if (actual !== ['accessory', 'armor', 'weapon'].sort().join(',')) fail(((sfDetailP02)=>new SfProjectCopyText("/source_bb4e18ac764f95a99c25685b",`装备位字段无效:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(actual)))
  return Object.fromEntries(Object.entries(slots).map(([slot, instanceId]) => {
    if (instanceId == null) return [slot, null]
    const instance = inventory.itemInstances[instanceId] ?? fail(((sfDetailP03,sfDetailP1)=>new SfProjectCopyText("/source_684e60b5ccfe037745b5de9a",`装备位引用未知物品实例:${sfDetailP03}:${sfDetailP1}`,{p0:sfDetailP03,p1:sfDetailP1}))(sfCopyParameter(slot),sfCopyParameter(instanceId)))
    const definition = modules.items.items.find(item => item.key === instance.itemKey) ?? fail(((sfDetailP04)=>new SfProjectCopyText("/source_5e0a279f0ad920f86e09f115",`装备位引用未知物品:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(instance.itemKey)))
    if (definition.kind !== 'equipment' || definition.equipmentSlotKey !== slot) fail(((sfDetailP05,sfDetailP12)=>new SfProjectCopyText("/source_1d9ef5802e3f066213c36000",`物品实例不能装备到${sfDetailP05}:${sfDetailP12}`,{p0:sfDetailP05,p1:sfDetailP12}))(sfCopyParameter(slot),sfCopyParameter(instanceId)))
    return [slot, definition.key]
  })) as EquipmentSlots
}

export function createTextOpenWorldInventoryCatalogV1(runtimePackage: TextOpenWorldRuntimePackageV1) {
  const modules = parseTextOpenWorldModulesV1(runtimePackage)
  const itemByKey = new Map(modules.items.items.map(item => [item.key, item]))
  const project = (inventory: Inventory) => {
    const quantities = deriveTextOpenWorldInventoryQuantitiesV1(modules, inventory)
    const removableQuantities = deriveTextOpenWorldRemovableInventoryQuantitiesV1(modules, inventory)
    return Object.entries(quantities).map(([itemKey, quantity]) => {
      const item = itemByKey.get(itemKey) ?? fail(((sfDetailP06)=>new SfProjectCopyText("/source_966df8acb4f6def31ea66053",`库存引用未知物品:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(itemKey)))
      const removableQuantity = removableQuantities[itemKey] ?? 0
      const instances = Object.entries(inventory.itemInstances).filter(([, instance]) => instance.itemKey === itemKey)
        .map(([itemInstanceId, instance]) => ({
          itemInstanceId, ...structuredClone(instance),
          equippedSlotKey: Object.entries(inventory.equippedItemInstanceIdBySlot).find(([, equippedId]) => equippedId === itemInstanceId)?.[0] ?? null,
        }))
      return {
        key: itemKey, item: structuredClone(item), quantity, removableQuantity, instances,
        actions: {
          usable: item.consumable && removableQuantity > 0,
          droppable: item.droppable && removableQuantity > 0,
          sellable: item.sellable && removableQuantity > 0,
          equipable: item.kind === 'equipment' && removableQuantity > 0,
        },
      }
    })
  }
  return {
    get: (itemKey: string): Item | null => itemByKey.has(itemKey) ? structuredClone(itemByKey.get(itemKey)!) : null,
    quantity: (inventory: Inventory, itemKey: string): number => deriveTextOpenWorldInventoryQuantitiesV1(modules, inventory)[itemKey] ?? 0,
    project,
  }
}

export function createTextOpenWorldItemInstanceIdV1(input: {
  appliedClaimCount: number
  effectKey: string
  ordinal: number
}): string {
  if (!Number.isSafeInteger(input.appliedClaimCount) || input.appliedClaimCount < 0 || !Number.isSafeInteger(input.ordinal) || input.ordinal < 1) fail(new SfProjectCopyText("/source_c7356e43ba0ab8e28b8a7d83",'物品实例序号无效'))
  return `instance.${input.appliedClaimCount + 1}.${input.effectKey}.${input.ordinal}`
}
