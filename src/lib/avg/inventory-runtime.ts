import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { NarrativeCondition, ProductRuntimeState } from '../types'
import { applyNarrativeEffects, evaluateNarrativeCondition } from '../narrative/blueprint'
import { avgItemActionPathV1, avgItemPathV1, AVG_UNHELD_V1, type AvgInventoryPlanV1 } from './inventory-contract'
import { avgInventoryValuesV1 } from './inventory-state'
import { assertAvgSystemStateV1, previewAvgSystemEffectsV1 } from './system-state'
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import { avgKey, avgRecord } from './protocol-validation'

function context(state: ProductRuntimeState): Record<string, unknown> {
  return { ...state.narrative!.variables, __visitedNodeKeys: state.narrative!.visitedNodeKeys,
    __selectedChoiceKeys: (state.narrative!.choiceHistory ?? []).map(h => h.choiceKey) }
}
function visible(predicate: NarrativeCondition, state: ProductRuntimeState): boolean { return evaluateNarrativeCondition(predicate, context(state)) }
function inventory(state: ProductRuntimeState): AvgInventoryPlanV1 | null { return state.avgRules?.systemPlan.version === 2 ? state.avgRules.systemPlan.inventory : null }
function availability(state: ProductRuntimeState, action: AvgInventoryPlanV1['actions'][number]): { visible: boolean; enabled: boolean; reason: string } {
  const plan = inventory(state)!, values = avgInventoryValuesV1(state.narrative!.variables), current = values.instances[action.instanceKey]
  const instance = plan.instances.find(i => i.key === action.instanceKey)!, item = plan.items.find(i => i.key === instance.itemKey)!
  const isVisible = !!state.narrative?.currentNodeKey && action.sceneKeys.includes(state.narrative.currentNodeKey)
    && visible(item.visibleWhen, state) && visible(action.visibleWhen, state)
  const owned = action.verb === 'gain' ? current.holder === AVG_UNHELD_V1 && current.quantity === 0 : current.holder === 'player' && current.quantity > 0
  const performed = action.once && values.actions[action.key].performed || action.verb === 'inspect' && current.inspected
  const enabled = isVisible && !state.narrative!.completed && owned && !performed && visible(action.enabledWhen, state)
  return { visible: isVisible, enabled, reason: performed ? getProjectCopy().text('/source_07f50d7f3254b209c25788c1') : !owned ? getProjectCopy().text('/source_204fc73aeb43500152853cec') : action.unavailableReason }
}
export interface AvgInventoryEntryV1 {
  instanceKey: string; category: 'item' | 'evidence'; name: string; description: string; quantity: number; inspected: boolean
  iconAssetKey: string | null; detailAssetKey: string | null
  actions: Array<{ key: string; label: string; enabled: boolean; reason: string; target: AvgInventoryPlanV1['actions'][number]['target'] }>
}
/** A public player projection. Unowned/hidden items and unrevealed variant
 * names, descriptions, media and responses are never returned by this API. */
export function projectAvgInventoryV1(state: ProductRuntimeState): { enabled: boolean; entries: AvgInventoryEntryV1[] } {
  const plan = inventory(state)
  if (!plan || !state.narrative) return { enabled: false, entries: [] }
  assertAvgSystemStateV1(state.avgRules!.systemPlan, state.narrative.variables)
  const values = avgInventoryValuesV1(state.narrative.variables)
  const entries = plan.instances.flatMap(i => {
    const current = values.instances[i.key], item = plan.items.find(item => item.key === i.itemKey)!
    if (current.holder !== 'player' || current.quantity < 1 || !visible(item.visibleWhen, state)) return []
    // Ordered variants are explicit; the first matching public view wins.
    const view = item.variants.find(v => visible(v.when, state)) ?? item
    return [{ instanceKey: i.key, category: item.category, name: view.name, description: view.description, quantity: current.quantity, inspected: current.inspected,
      iconAssetKey: view.iconAssetKey, detailAssetKey: view.detailAssetKey,
      actions: plan.actions.filter(a => a.instanceKey === i.key && a.verb !== 'gain').flatMap(a => {
        const status = availability(state, a)
        if (!status.visible || a.verb === 'inspect' && current.inspected) return []
        return [{ key: a.key, label: a.label, enabled: status.enabled, reason: status.enabled ? '' : status.reason, target: a.target }]
      }) }]
  })
  return { enabled: entries.length > 0, entries }
}
export function applyAvgInventoryActionV1(state: ProductRuntimeState, value: unknown): void {
  const plan = inventory(state)
  if (!plan || !state.narrative) throw new SfProjectCopyError("/source_99a3978bbd4263acfed4484d", '[avg-inventory] 当前来源未启用物件模块')
  const payload = avgRecord(value, ['actionKey','target'], new SfForwardedCopy("/source_180477d83989ed5ab331298c",'inventory command'))
  const action = plan.actions.find(a => a.key === avgKey(payload.actionKey, new SfForwardedCopy("/source_b12c4f7a3b486779f7eb5d3c",'item actionKey')))
  if (!action || canonicalProductProductionJsonV2(action.target) !== canonicalProductProductionJsonV2(payload.target)) throw new SfProjectCopyError("/source_b5e3c6c8f56009a6f27d3ff8", '[avg-inventory] 物件行动/目标与冻结规则不一致')
  const status = availability(state, action)
  if (!status.enabled) throw ((sfErrorP0) => new SfProjectCopyError("/source_c00762a5548bbc9c60be8aea", `[avg-inventory] 操作不可用：${sfErrorP0}`, {p0: sfErrorP0}))(`${(status.reason)}`)
  const before = avgInventoryValuesV1(state.narrative.variables).instances[action.instanceKey]
  let variables = previewAvgSystemEffectsV1(state.avgRules!.systemPlan, state.narrative.variables, action.effects)
  const after = avgInventoryValuesV1(variables).instances[action.instanceKey]
  if (action.verb === 'inspect' && canonicalProductProductionJsonV2(avgInventoryValuesV1(state.narrative.variables).instances) !== canonicalProductProductionJsonV2(avgInventoryValuesV1(variables).instances)) throw new SfProjectCopyError("/source_5ed0c71cb0d8c204a7c295f7", '[avg-inventory] 查看不能改变持有物件；请声明独立操作')
  if (action.verb === 'gain' && (after.holder !== 'player' || after.quantity < 1)
    || action.verb === 'transfer' && (after.holder !== action.target!.key || after.quantity !== before.quantity)
    || action.verb === 'change-state' && before.state === after.state
    || action.verb === 'remove' && after.quantity >= before.quantity) throw new SfProjectCopyError("/source_4e299c323121a9ab4689560a", '[avg-inventory] 操作后果不符合声明的物件语义')
  variables = applyNarrativeEffects([
    { op: 'set', path: avgItemActionPathV1(action.key), value: true },
    ...(action.verb === 'inspect' ? [{ op: 'set' as const, path: avgItemPathV1(action.instanceKey, 'inspected'), value: true }] : []),
  ], variables)
  assertAvgSystemStateV1(state.avgRules!.systemPlan, variables)
  state.narrative.variables = variables
  // No scene entry, beat completion, Cue restart or choice-history fabrication.
}
