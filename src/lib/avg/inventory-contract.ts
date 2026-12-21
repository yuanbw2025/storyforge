import type { ProjectCopyFragment } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { NarrativeCondition, NarrativeEffect } from '../types'
import { avgBoolean, avgEnum, avgKey, avgList, avgNumber, avgRecord, avgText, avgUnique } from './protocol-validation'
import type { AvgStateSlotV1 } from './system-contract'

export const AVG_UNHELD_V1 = '@none'
export const AVG_ITEM_VERBS_V1 = ['gain','inspect','use','present','transfer','change-state','remove'] as const
export interface AvgInventoryPlanV1 {
  schema: 'storyforge.avg.inventory-plan'; version: 1
  items: Array<{ key: string; category: 'item' | 'evidence'; name: string; description: string; unique: boolean; maxQuantity: number
    states: string[]; transitions: Array<{ from: string; to: string }>; visibleWhen: NarrativeCondition
    variants: Array<{ key: string; when: NarrativeCondition; name: string; description: string; iconAssetKey: string | null; detailAssetKey: string | null }>
    iconAssetKey: string | null; detailAssetKey: string | null }>
  instances: Array<{ key: string; itemKey: string; holderKey: string; quantity: number; state: string; inspected: boolean }>
  actions: Array<{ key: string; instanceKey: string; verb: typeof AVG_ITEM_VERBS_V1[number]; target: { kind: 'character' | 'instance' | 'scene'; key: string } | null
    sceneKeys: string[]; label: string; unavailableReason: string; visibleWhen: NarrativeCondition; enabledWhen: NarrativeCondition
    once: boolean; effects: NarrativeEffect[]; feedback: string }>
}
function key(value: unknown, label: string | ProjectCopyFragment): string {
  const result = avgKey(value, label)
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(result) || ['constructor','prototype'].includes(result)) throw ((sfErrorP0) => new SfProjectCopyError("/source_9cc929adf9994e6ca0ff7803", `[avg-inventory] ${sfErrorP0} 必须为安全标识`, {p0: sfErrorP0}))(`${(label)}`)
  return result
}
export function avgItemPathV1(instanceKey: string, field: 'holder' | 'quantity' | 'state' | 'inspected'): string {
  return `avg.inventory.instances.${key(instanceKey, 'instanceKey')}.${field}`
}
export function avgItemActionPathV1(actionKey: string): string { return `avg.inventory.actions.${key(actionKey, 'itemActionKey')}.performed` }
function asset(value: unknown): string | null { return value === null ? null : avgKey(value, new SfForwardedCopy("/source_115ba5d7722027653deb8a65",'item assetKey')) }
/** Structural inventory parsing is shared by author, compiler and runtime.
 * Predicates/effects use the system's existing bounded finite grammar. */
export function parseAvgInventoryPlanV1(value: unknown, parsers: { condition(value: unknown): NarrativeCondition; effects(value: unknown): NarrativeEffect[] }): AvgInventoryPlanV1 {
  const row = avgRecord(value, ['schema','version','items','instances','actions'], new SfForwardedCopy("/source_11a8f12f99fa89f30c262ee3",'inventory plan'))
  if (row.schema !== 'storyforge.avg.inventory-plan' || row.version !== 1) throw new SfProjectCopyError("/source_5bd07f67ae4061774cea77a6", '[avg-inventory] schema/version 无效')
  const items = avgUnique(avgList(row.items, 'items', value => {
    const r = avgRecord(value, ['key','category','name','description','unique','maxQuantity','states','transitions','visibleWhen','variants','iconAssetKey','detailAssetKey'], 'item')
    const states = avgUnique(avgList(r.states, new SfForwardedCopy2("/source_eb11e81f9fdee0c3ea0640ce",'item states'), key, 100), v => v, new SfForwardedCopy("/source_eb11e81f9fdee0c3ea0640ce",'item states'))
    if (!states.length) throw new SfProjectCopyError("/source_b08324e3aef51c1aeb8f4dcd", '[avg-inventory] 物件状态不能为空')
    const transitions = avgUnique(avgList(r.transitions, 'transitions', value => {
      const t = avgRecord(value, ['from','to'], 'transition'), from = key(t.from, 'from'), to = key(t.to, 'to')
      if (!states.includes(from) || !states.includes(to) || from === to) throw new SfProjectCopyError("/source_6ac62b2f27dde0fec9b72636", '[avg-inventory] 状态转换无效')
      return { from, to }
    }, 1000), t => `${t.from}:${t.to}`, 'transitions')
    const unique = avgBoolean(r.unique, 'unique'), maxQuantity = avgNumber(r.maxQuantity, 'maxQuantity', 1, 1_000_000)
    if (unique && maxQuantity !== 1) throw new SfProjectCopyError("/source_6f196144e5bbc5393987f8ab", '[avg-inventory] 唯一物件数量上限必须为 1')
    const variants = avgUnique(avgList(r.variants, 'variants', value => {
      const v = avgRecord(value, ['key','when','name','description','iconAssetKey','detailAssetKey'], new SfForwardedCopy("/source_50ff4b6aa6e7c325eae38f17",'item variant'))
      return { key: key(v.key, 'variantKey'), when: parsers.condition(v.when), name: avgText(v.name, 'variant.name', 200), description: avgText(v.description, 'variant.description', 10_000), iconAssetKey: asset(v.iconAssetKey), detailAssetKey: asset(v.detailAssetKey) }
    }, 100), v => v.key, 'variants')
    return { key: key(r.key, 'itemKey'), category: avgEnum(r.category, ['item','evidence'] as const, 'category'), name: avgText(r.name, 'item.name', 200), description: avgText(r.description, 'item.description', 10_000), unique, maxQuantity,
      states, transitions, visibleWhen: parsers.condition(r.visibleWhen), variants, iconAssetKey: asset(r.iconAssetKey), detailAssetKey: asset(r.detailAssetKey) }
  }, 1000), v => v.key, 'items')
  const instances = avgUnique(avgList(row.instances, 'instances', value => {
    const r = avgRecord(value, ['key','itemKey','holderKey','quantity','state','inspected'], new SfForwardedCopy("/source_651eaed3ab9f656c2d01c1d4",'item instance'))
    return { key: key(r.key, 'instanceKey'), itemKey: key(r.itemKey, 'itemKey'), holderKey: r.holderKey === AVG_UNHELD_V1 ? AVG_UNHELD_V1 : key(r.holderKey, 'holderKey'), quantity: avgNumber(r.quantity, 'quantity', 0, 1_000_000), state: key(r.state, 'state'), inspected: avgBoolean(r.inspected, 'inspected') }
  }, 2000), v => v.key, 'instances')
  for (const item of items) if (item.unique && instances.filter(i => i.itemKey === item.key).length > 1) throw new SfProjectCopyError("/source_830ed3a37ee91560d68c3419", '[avg-inventory] 唯一物件不得创建多个实例')
  const actions = avgUnique(avgList(row.actions, new SfForwardedCopy2("/source_29f00321a8869e091039baab",'item actions'), value => {
    const r = avgRecord(value, ['key','instanceKey','verb','target','sceneKeys','label','unavailableReason','visibleWhen','enabledWhen','once','effects','feedback'], new SfForwardedCopy("/source_3da56bbff7404c009d2c2aca",'item action'))
    const target = r.target === null ? null : (() => { const t = avgRecord(r.target, ['kind','key'], new SfForwardedCopy("/source_fd648b1196bb4799db2737c5",'item target')); return { kind: avgEnum(t.kind, ['character','instance','scene'] as const, 'target.kind'), key: avgKey(t.key, 'target.key') } })()
    const verb = avgEnum(r.verb, AVG_ITEM_VERBS_V1, new SfForwardedCopy("/source_9dcc44fb127e844894d47619",'item verb')), once = avgBoolean(r.once, 'once')
    if (verb === 'inspect' && !once) throw new SfProjectCopyError("/source_d4531936ea0d25d028b529d3", '[avg-inventory] 查看奖励必须仅执行一次')
    if ((verb === 'present' || verb === 'transfer') && target?.kind !== 'character') throw new SfProjectCopyError("/source_01a3785906e345830580f772", '[avg-inventory] 出示/转移必须指定人物目标')
    const sceneKeys = avgUnique(avgList(r.sceneKeys, 'sceneKeys', avgKey, 1000), v => v, 'sceneKeys')
    if (!sceneKeys.length) throw new SfProjectCopyError("/source_ccfedeb84337a34ef65f9c36", '[avg-inventory] 操作必须声明适用场景')
    return { key: key(r.key, 'itemActionKey'), instanceKey: key(r.instanceKey, 'instanceKey'), verb, target, sceneKeys, label: avgText(r.label, 'label', 200), unavailableReason: avgText(r.unavailableReason, 'unavailableReason', 1000),
      visibleWhen: parsers.condition(r.visibleWhen), enabledWhen: parsers.condition(r.enabledWhen), once, effects: parsers.effects(r.effects), feedback: avgText(r.feedback, 'feedback', 2000) }
  }, 5000), v => v.key, new SfForwardedCopy("/source_29f00321a8869e091039baab",'item actions'))
  for (const i of instances) if (!items.some(item => item.key === i.itemKey)) throw new SfProjectCopyError("/source_50440f274b2475ef248cac9f", '[avg-inventory] 实例引用未知物件')
  for (const a of actions) if (!instances.some(i => i.key === a.instanceKey)) throw new SfProjectCopyError("/source_e43367b570e88168d50d0927", '[avg-inventory] 操作引用未知实例')
  for (const i of instances) if (actions.filter(a => a.instanceKey === i.key && a.verb === 'inspect').length > 1) throw new SfProjectCopyError("/source_390ba94cd22cd7ec60b4d427", '[avg-inventory] 同一实例只能声明一个首次查看操作')
  return { schema: 'storyforge.avg.inventory-plan', version: 1, items, instances, actions }
}
export function avgInventoryStateSlotsV1(inventory: AvgInventoryPlanV1, holders: string[]): AvgStateSlotV1[] {
  return [...inventory.instances.flatMap(i => {
    const item = inventory.items.find(item => item.key === i.itemKey)!
    return [
      { path: avgItemPathV1(i.key, 'holder'), definition: { key: `${i.key}.holder`, kind: 'enum' as const, initial: i.holderKey, values: [AVG_UNHELD_V1,'player',...holders], optional: false } },
      { path: avgItemPathV1(i.key, 'quantity'), definition: { key: `${i.key}.quantity`, kind: 'number' as const, initial: i.quantity, minimum: 0, maximum: item.maxQuantity, integer: true, optional: false } },
      { path: avgItemPathV1(i.key, 'state'), definition: { key: `${i.key}.state`, kind: 'enum' as const, initial: i.state, values: item.states, optional: false } },
      { path: avgItemPathV1(i.key, 'inspected'), definition: { key: `${i.key}.inspected`, kind: 'boolean' as const, initial: i.inspected, optional: false } },
    ]
  }), ...inventory.actions.map(a => ({ path: avgItemActionPathV1(a.key), definition: { key: a.key, kind: 'boolean' as const, initial: false, optional: false } }))]
}
