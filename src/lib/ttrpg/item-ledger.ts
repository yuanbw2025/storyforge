import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { RuleItemDefinitionV1, TtrpgInventoryStateV2, TtrpgItemDefinitionV2, TtrpgItemInstanceV2 } from '../types'

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

export type TtrpgItemCommandV2 =
  | { commandId: string; kind: 'grant'; instanceId: string; definitionRef: string; ownerRef: string | null; locationRef: string | null; quantity: number; eventId: string }
  | { commandId: string; kind: 'remove'; instanceId: string; expectedOwnerRef: string | null; quantity: number }
  | { commandId: string; kind: 'transfer'; instanceId: string; expectedOwnerRef: string | null; destinationOwnerRef: string | null }
  | { commandId: string; kind: 'use'; instanceId: string; expectedOwnerRef: string | null; amount: number }
  | { commandId: string; kind: 'equip'; instanceId: string; expectedOwnerRef: string; slots: string[] }
  | { commandId: string; kind: 'unequip'; instanceId: string; expectedOwnerRef: string }
  | { commandId: string; kind: 'attune'; instanceId: string; expectedOwnerRef: string }
  | { commandId: string; kind: 'damage'; instanceId: string; amount: number }
  | { commandId: string; kind: 'repair'; instanceId: string; amount: number }

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_9d17b609d8ae7abb1179d002", `[ttrpg-item] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function key(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string') fail(((sfDetailP0)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP0} 必须是字符串`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  const result = value.trim()
  if (!KEY.test(result)) fail(((sfDetailP02)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP02} 无效`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return result
}

function nullableKey(value: unknown, label: string | SfProjectCopyFragment): string | null {
  return value == null ? null : key(value, label)
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return Number(value)
}

export function parseTtrpgItemCommandV2(value: unknown): TtrpgItemCommandV2 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_5f4ad9d1630996f04fe1b71d",'物品命令必须是对象'))
  const row = value as Record<string, unknown>
  const commandId = key(row.commandId, 'commandId')
  const instanceId = key(row.instanceId, 'instanceId')
  const kind = String(row.kind) as TtrpgItemCommandV2['kind']
  const exact = (fields: string[]) => {
    if (Object.keys(row).sort().join(',') !== fields.sort().join(',')) fail(((sfDetailP04)=>new SfProjectCopyText("/source_b1fac0a4eb6fcbc54a871089",`${sfDetailP04} 命令字段不精确`,{p0:sfDetailP04}))(sfCopyParameter(kind)))
  }
  if (kind === 'grant') {
    exact(['commandId', 'kind', 'instanceId', 'definitionRef', 'ownerRef', 'locationRef', 'quantity', 'eventId'])
    return { commandId, kind, instanceId, definitionRef: key(row.definitionRef, 'definitionRef'), ownerRef: nullableKey(row.ownerRef, 'ownerRef'), locationRef: nullableKey(row.locationRef, 'locationRef'), quantity: integer(row.quantity, 'quantity', 1, 100_000), eventId: key(row.eventId, 'eventId') }
  }
  if (kind === 'remove') {
    exact(['commandId', 'kind', 'instanceId', 'expectedOwnerRef', 'quantity'])
    return { commandId, kind, instanceId, expectedOwnerRef: nullableKey(row.expectedOwnerRef, 'expectedOwnerRef'), quantity: integer(row.quantity, 'quantity', 1, 100_000) }
  }
  if (kind === 'transfer') {
    exact(['commandId', 'kind', 'instanceId', 'expectedOwnerRef', 'destinationOwnerRef'])
    return { commandId, kind, instanceId, expectedOwnerRef: nullableKey(row.expectedOwnerRef, 'expectedOwnerRef'), destinationOwnerRef: nullableKey(row.destinationOwnerRef, 'destinationOwnerRef') }
  }
  if (kind === 'use') {
    exact(['commandId', 'kind', 'instanceId', 'expectedOwnerRef', 'amount'])
    return { commandId, kind, instanceId, expectedOwnerRef: nullableKey(row.expectedOwnerRef, 'expectedOwnerRef'), amount: integer(row.amount, 'amount', 1, 100_000) }
  }
  if (kind === 'equip') {
    exact(['commandId', 'kind', 'instanceId', 'expectedOwnerRef', 'slots'])
    if (!Array.isArray(row.slots) || !row.slots.length || row.slots.length > 20) fail(new SfProjectCopyText("/source_2153d8232dbfc9801fbe444d",'slots 无效'))
    return { commandId, kind, instanceId, expectedOwnerRef: key(row.expectedOwnerRef, 'expectedOwnerRef'), slots: row.slots.map((slot, index) => key(slot, `slots[${index}]`)) }
  }
  if (kind === 'unequip' || kind === 'attune') {
    exact(['commandId', 'kind', 'instanceId', 'expectedOwnerRef'])
    return { commandId, kind, instanceId, expectedOwnerRef: key(row.expectedOwnerRef, 'expectedOwnerRef') }
  }
  if (kind === 'damage' || kind === 'repair') {
    exact(['commandId', 'kind', 'instanceId', 'amount'])
    return { commandId, kind, instanceId, amount: integer(row.amount, 'amount', 1, 100_000) }
  }
  fail(new SfProjectCopyText("/source_cb4f269e64a8153a0f2bdd3f",'物品命令 kind 无效'))
}

export function parseTtrpgItemDefinitionV2(value: unknown): TtrpgItemDefinitionV2 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_7d3a96d8d6fc3a8c50c9bb52",'物品定义必须是对象'))
  const row = value as Record<string, unknown>
  const expected = ['itemKey', 'title', 'category', 'tags', 'stackPolicy', 'maxStack', 'weight', 'equipSlots', 'requiresAttunement', 'maximumCharges', 'maximumDurability', 'useActions', 'publicDescription', 'secretPropertyKeys']
  if (Object.keys(row).sort().join(',') !== expected.sort().join(',')) fail(new SfProjectCopyText("/source_2ed50701b4cf7c0bdebf67a7",'物品定义字段不精确'))
  const text = (raw: unknown, label: string, maximum: number) => {
    if (typeof raw !== 'string' || !raw.trim() || raw.trim().length > maximum) fail(((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
    return raw.trim().normalize('NFC')
  }
  const keys = (raw: unknown, label: string, maximum: number) => {
    if (!Array.isArray(raw) || raw.length > maximum) fail(((sfDetailP06)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP06} 无效`,{p0:sfDetailP06}))(sfCopyParameter(label)))
    const result = raw.map((item, index) => key(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
    if (new Set(result).size !== result.length) fail(((sfDetailP07)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP07} 不允许重复`,{p0:sfDetailP07}))(sfCopyParameter(label)))
    return result
  }
  const tags = Array.isArray(row.tags) ? row.tags.map((item, index) => text(item, `tags[${index}]`, 100)) : fail(new SfProjectCopyText("/source_2a1bd2f1559d1675fdf28df8",'tags 无效'))
  if (new Set(tags).size !== tags.length || tags.length > 100) fail(new SfProjectCopyText("/source_380e36500c89520d3afcd6d8",'tags 无效或重复'))
  const stackPolicy = String(row.stackPolicy) as TtrpgItemDefinitionV2['stackPolicy']
  if (!['unique', 'stackable'].includes(stackPolicy)) fail(new SfProjectCopyText("/source_34ff66da0475db25eb3c2076",'stackPolicy 无效'))
  const maxStack = row.maxStack == null ? null : integer(row.maxStack, 'maxStack', 1, 100_000)
  if (stackPolicy === 'unique' && maxStack != null && maxStack !== 1) fail(new SfProjectCopyText("/source_20de71985a3cc9c322d38352",'unique 物品 maxStack 只能为 null 或 1'))
  if (stackPolicy === 'stackable' && maxStack == null) fail(new SfProjectCopyText("/source_34f3db6de08667f34aa05bca",'stackable 物品必须声明 maxStack'))
  const weight = row.weight == null ? null : Number(row.weight)
  if (weight != null && (!Number.isFinite(weight) || weight < 0 || weight > 1_000_000)) fail(new SfProjectCopyText("/source_c745be9477c5bae4b9d2166c",'weight 无效'))
  if (typeof row.requiresAttunement !== 'boolean') fail(new SfProjectCopyText("/source_bb9ac06dec1e5c8b5491966f",'requiresAttunement 无效'))
  return {
    itemKey: key(row.itemKey, 'itemKey'), title: text(row.title, 'title', 300), category: key(row.category, 'category'),
    tags, stackPolicy, maxStack, weight,
    equipSlots: keys(row.equipSlots, 'equipSlots', 20), requiresAttunement: row.requiresAttunement,
    maximumCharges: row.maximumCharges == null ? null : integer(row.maximumCharges, 'maximumCharges', 0, 100_000),
    maximumDurability: row.maximumDurability == null ? null : integer(row.maximumDurability, 'maximumDurability', 1, 100_000),
    useActions: keys(row.useActions, 'useActions', 100), publicDescription: text(row.publicDescription, 'publicDescription', 10_000),
    secretPropertyKeys: keys(row.secretPropertyKeys, 'secretPropertyKeys', 100),
  }
}

export function createEmptyTtrpgInventoryV2(): TtrpgInventoryStateV2 {
  return { schema: 'storyforge.ttrpg-inventory', version: 2, items: {}, appliedCommandIds: [] }
}

export function ttrpgItemDefinitionFromRuleV1(item: RuleItemDefinitionV1): TtrpgItemDefinitionV2 {
  const mechanics = item.mechanics
  return parseTtrpgItemDefinitionV2({
    itemKey: item.key, title: item.name, category: mechanics?.category ?? 'item', tags: item.tags,
    stackPolicy: mechanics?.stackPolicy ?? 'unique', maxStack: mechanics?.maxStack ?? 1,
    weight: mechanics?.weight ?? null, equipSlots: mechanics?.equipSlots ?? [],
    requiresAttunement: mechanics?.requiresAttunement ?? false,
    maximumCharges: mechanics?.maximumCharges ?? null,
    maximumDurability: mechanics?.maximumDurability ?? null, useActions: item.grantedActionKeys,
    publicDescription: item.description, secretPropertyKeys: [],
  })
}

export function parseTtrpgInventoryStateV2(value: unknown): TtrpgInventoryStateV2 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_f175f70e208fb6ae562480f7",'库存状态必须是对象'))
  const row = value as Record<string, unknown>
  if (Object.keys(row).sort().join(',') !== 'appliedCommandIds,items,schema,version'
    || row.schema !== 'storyforge.ttrpg-inventory' || row.version !== 2
    || !row.items || typeof row.items !== 'object' || Array.isArray(row.items)
    || !Array.isArray(row.appliedCommandIds) || row.appliedCommandIds.length > 100_000) fail(new SfProjectCopyText("/source_eacb9829c1fa557d3d6fa6c6",'库存状态无效'))
  const appliedCommandIds = row.appliedCommandIds.map((item, index) => key(item, `appliedCommandIds[${index}]`))
  if (new Set(appliedCommandIds).size !== appliedCommandIds.length) fail(new SfProjectCopyText("/source_bfff0d750e3fc398c0f2695e",'库存命令记录重复'))
  const items: Record<string, TtrpgItemInstanceV2> = {}
  const rawItems = row.items as Record<string, unknown>
  if (Object.keys(rawItems).length > 100_000) fail(new SfProjectCopyText("/source_c95a0d1c7e04f5c6ccdfd592",'物品实例过多'))
  for (const [instanceKey, raw] of Object.entries(rawItems)) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_5b8ef071b978eebda8cbe1e1",`物品实例 ${sfDetailP08} 无效`,{p0:sfDetailP08}))(sfCopyParameter(instanceKey)))
    const item = raw as Record<string, unknown>
    const expected = ['itemInstanceId', 'definitionRef', 'ownerRef', 'containerRef', 'locationRef', 'quantity', 'charges', 'durability', 'equippedSlots', 'attunedToActorRef', 'identification', 'acquiredByEventId', 'customName', 'stateTags']
    if (Object.keys(item).sort().join(',') !== expected.sort().join(',')) fail(((sfDetailP09)=>new SfProjectCopyText("/source_cd4f29b1816e1107d1d1ba85",`物品实例 ${sfDetailP09} 字段不精确`,{p0:sfDetailP09}))(sfCopyParameter(instanceKey)))
    const itemInstanceId = key(item.itemInstanceId, 'itemInstanceId')
    if (itemInstanceId !== instanceKey) fail(((sfDetailP010)=>new SfProjectCopyText("/source_db10c4e2d5152597e61fc0da",`物品实例索引不一致:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(instanceKey)))
    const stringArray = (input: unknown, label: string) => {
      if (!Array.isArray(input) || input.length > 100) fail(((sfDetailP011)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP011} 无效`,{p0:sfDetailP011}))(sfCopyParameter(label)))
      const result = input.map((value, index) => key(value, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
      if (new Set(result).size !== result.length) fail(((sfDetailP012)=>new SfProjectCopyText("/source_6330cb016560dcb01d1206bb",`${sfDetailP012} 重复`,{p0:sfDetailP012}))(sfCopyParameter(label)))
      return result
    }
    const identification = String(item.identification) as TtrpgItemInstanceV2['identification']
    if (!['unknown', 'partly-known', 'identified'].includes(identification)) fail(new SfProjectCopyText("/source_4e5f14da731399f47e8a590d",'identification 无效'))
    items[instanceKey] = {
      itemInstanceId, definitionRef: key(item.definitionRef, 'definitionRef'),
      ownerRef: nullableKey(item.ownerRef, 'ownerRef'), containerRef: nullableKey(item.containerRef, 'containerRef'),
      locationRef: nullableKey(item.locationRef, 'locationRef'), quantity: integer(item.quantity, 'quantity', 1, 100_000),
      charges: item.charges == null ? null : integer(item.charges, 'charges', 0, 100_000),
      durability: item.durability == null ? null : integer(item.durability, 'durability', 0, 100_000),
      equippedSlots: stringArray(item.equippedSlots, 'equippedSlots'),
      attunedToActorRef: nullableKey(item.attunedToActorRef, 'attunedToActorRef'), identification,
      acquiredByEventId: key(item.acquiredByEventId, 'acquiredByEventId'),
      customName: item.customName == null ? null : String(item.customName).trim().normalize('NFC'),
      stateTags: stringArray(item.stateTags, 'stateTags'),
    }
    if ((items[instanceKey].customName?.length ?? 0) > 300) fail(new SfProjectCopyText("/source_b9f2117b5d5ae5f0e79de831",'customName 过长'))
  }
  return { schema: 'storyforge.ttrpg-inventory', version: 2, items, appliedCommandIds }
}

function assertInventory(value: TtrpgInventoryStateV2): void {
  parseTtrpgInventoryStateV2(value)
}

export function applyTtrpgItemCommandV2(input: {
  state: TtrpgInventoryStateV2
  definitions: Record<string, TtrpgItemDefinitionV2>
  command: TtrpgItemCommandV2
}): { state: TtrpgInventoryStateV2; changedItemIds: string[]; replayed: boolean } {
  assertInventory(input.state)
  const command = parseTtrpgItemCommandV2(input.command)
  const commandId = command.commandId
  if (input.state.appliedCommandIds.includes(commandId)) {
    return { state: structuredClone(input.state), changedItemIds: [], replayed: true }
  }
  const definitions = Object.fromEntries(Object.entries(input.definitions).map(([definitionKey, definition]) => {
    const parsed = parseTtrpgItemDefinitionV2(definition)
    if (definitionKey !== parsed.itemKey) fail(((sfDetailP013)=>new SfProjectCopyText("/source_30d0f7272153d98d43d026a5",`物品定义索引不一致:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(definitionKey)))
    return [definitionKey, parsed]
  }))
  const state = structuredClone(input.state)
  const instanceId = command.instanceId
  if (command.kind === 'grant') {
    if (state.items[instanceId]) fail(new SfProjectCopyText("/source_97836649047cf0e617956d70",'物品实例已经存在'))
    const definitionRef = command.definitionRef
    const definition = definitions[definitionRef]
    if (!definition) fail(new SfProjectCopyText("/source_9e3d0f3924e69d12e7c8b879",'物品定义不存在'))
    const quantity = integer(command.quantity, 'quantity', 1, definition.maxStack ?? 1)
    state.items[instanceId] = {
      itemInstanceId: instanceId, definitionRef,
      ownerRef: command.ownerRef, containerRef: null,
      locationRef: command.locationRef, quantity,
      charges: definition.maximumCharges, durability: definition.maximumDurability,
      equippedSlots: [], attunedToActorRef: null, identification: 'identified',
      acquiredByEventId: command.eventId, customName: null, stateTags: [],
    }
  } else {
    const item = state.items[instanceId]
    if (!item) fail(new SfProjectCopyText("/source_5c4c7ab40a113889f1f1d309",'物品实例不存在'))
    const definition = definitions[item.definitionRef]
    if (!definition) fail(new SfProjectCopyText("/source_dc8eeb767ceb9e04ddfcde82",'物品实例引用未知定义'))
    if ('expectedOwnerRef' in command
      && item.ownerRef !== command.expectedOwnerRef) fail(new SfProjectCopyText("/source_472e36a3880c7243d5adc46a",'物品所有者已变化，拒绝并发或过期命令'))
    if (command.kind === 'remove') {
      const quantity = integer(command.quantity, 'quantity', 1, item.quantity)
      if (quantity === item.quantity) delete state.items[instanceId]
      else item.quantity -= quantity
    } else if (command.kind === 'transfer') {
      item.ownerRef = command.destinationOwnerRef
      item.containerRef = null; item.locationRef = null; item.equippedSlots = []; item.attunedToActorRef = null
    } else if (command.kind === 'use') {
      const amount = command.amount
      if (item.charges != null) {
        if (item.charges < amount) fail(new SfProjectCopyText("/source_27e9589413d8e388a3026010",'物品充能不足'))
        item.charges -= amount
      } else {
        if (item.quantity < amount) fail(new SfProjectCopyText("/source_8e2fefdb063dfb7d726360ed",'物品数量不足'))
        item.quantity -= amount
        if (item.quantity === 0) delete state.items[instanceId]
      }
    } else if (command.kind === 'equip') {
      const slots = command.slots
      if (!slots.length || new Set(slots).size !== slots.length || slots.some(slot => !definition.equipSlots.includes(slot))) {
        fail(new SfProjectCopyText("/source_3aa08ed907b60575aa27040c",'装备槽位无效'))
      }
      const occupied = Object.values(state.items).some(other => other.itemInstanceId !== instanceId
        && other.ownerRef === item.ownerRef && other.equippedSlots.some(slot => slots.includes(slot)))
      if (occupied) fail(new SfProjectCopyText("/source_defa95a85061084df2c008c4",'装备槽位已被占用'))
      if (definition.requiresAttunement && item.attunedToActorRef !== item.ownerRef) fail(new SfProjectCopyText("/source_f2e41f117ce2246adc476aa6",'物品尚未与所有者绑定'))
      item.equippedSlots = slots
    } else if (command.kind === 'unequip') {
      item.equippedSlots = []
    } else if (command.kind === 'attune') {
      if (!definition.requiresAttunement) fail(new SfProjectCopyText("/source_4aae28bcbc6dadd392c327be",'物品不需要绑定'))
      item.attunedToActorRef = item.ownerRef
    } else if (command.kind === 'damage') {
      if (item.durability == null) fail(new SfProjectCopyText("/source_2a16fd58a25acc64510078ce",'物品没有耐久规则'))
      item.durability = Math.max(0, item.durability - command.amount)
      if (item.durability === 0 && !item.stateTags.includes('broken')) item.stateTags.push('broken')
    } else if (command.kind === 'repair') {
      if (item.durability == null || definition.maximumDurability == null) fail(new SfProjectCopyText("/source_2a16fd58a25acc64510078ce",'物品没有耐久规则'))
      item.durability = Math.min(definition.maximumDurability, item.durability + command.amount)
      if (item.durability > 0) item.stateTags = item.stateTags.filter(tag => tag !== 'broken')
    }
  }
  state.appliedCommandIds.push(commandId)
  if (state.appliedCommandIds.length > 100_000) fail(new SfProjectCopyText("/source_2ed7ce3675a6d7926f587fb3",'物品幂等记录达到上限，需要压缩检查点'))
  return { state, changedItemIds: [instanceId], replayed: false }
}

export function inventoryItemsForOwnerV2(state: TtrpgInventoryStateV2, ownerRef: string): TtrpgItemInstanceV2[] {
  const owner = key(ownerRef, 'ownerRef')
  return Object.values(state.items).filter(item => item.ownerRef === owner).map(item => structuredClone(item))
}
