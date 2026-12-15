import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  TextOpenWorldCraftingAuthorizationV1,
  TextOpenWorldEffectStateV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'
import { createTextOpenWorldItemInstanceIdV1, deriveTextOpenWorldInventoryQuantitiesV1 } from './inventory'

type Recipe = TextOpenWorldParsedModulesV1['crafting']['recipes'][number]

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_8e5a650ae970dd3498ba2c32", `[text-open-world-crafting] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function quantity(value: unknown, maximum: number, label = 'quantity'): number {
  if (!Number.isSafeInteger(value) || Number(value) < 1 || Number(value) > maximum) fail(((sfDetailP0,sfDetailP1)=>new SfProjectCopyText("/source_37aee3093e0c6a1b70fbe44c",`${sfDetailP0}必须是1到${sfDetailP1}的安全整数`,{p0:sfDetailP0,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  return Number(value)
}

function itemCount(modules: TextOpenWorldParsedModulesV1, state: TextOpenWorldEffectStateV1, itemKey: string): number {
  return deriveTextOpenWorldInventoryQuantitiesV1(modules, state.inventory)[itemKey] ?? 0
}

function maximumOutputQuantity(modules: TextOpenWorldParsedModulesV1, state: TextOpenWorldEffectStateV1, recipe: Recipe): number {
  let maximum = modules.crafting.rules.maximumBatchQuantity
  for (const output of recipe.outputs) {
    const item = modules.items.items.find(candidate => candidate.key === output.itemKey) ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_249ebe41a743861e0cde8fca",`配方输出物品不存在:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(output.itemKey)))
    const before = itemCount(modules, state, output.itemKey)
    if (item.stackPolicy === 'stacked') maximum = Math.min(maximum, Math.floor((item.maximumStack! - before) / output.quantity))
    else if (item.unique) maximum = Math.min(maximum, before > 0 ? 0 : Math.floor(1 / output.quantity))
  }
  return Math.max(0, maximum)
}

function maximumMaterialQuantity(modules: TextOpenWorldParsedModulesV1, state: TextOpenWorldEffectStateV1, recipe: Recipe): number {
  return Math.max(0, Math.min(
    modules.crafting.rules.maximumBatchQuantity,
    ...recipe.ingredients.map(ingredient => Math.floor(itemCount(modules, state, ingredient.itemKey) / ingredient.quantity)),
  ))
}

function maximumUnitBoundQuantity(modules: TextOpenWorldParsedModulesV1, recipe: Recipe): number {
  const unitsPerBatch = [...recipe.ingredients, ...recipe.outputs].reduce((sum, item) => sum + item.quantity, 0)
  return Math.max(0, Math.floor(modules.crafting.rules.maximumTotalItemUnitsPerAction / unitsPerBatch))
}

export interface TextOpenWorldCraftingProjectionV1 {
  recipe: Recipe
  known: boolean
  atRequiredStation: boolean
  maximumCraftableQuantity: number
  available: boolean
  unavailableReasons: Array<'recipe-unknown' | 'wrong-station' | 'materials-insufficient' | 'output-capacity'>
}

export interface TextOpenWorldCraftingCatalogV1 {
  project(input: { state: TextOpenWorldEffectStateV1 }): TextOpenWorldCraftingProjectionV1[]
  prepare(input: { state: TextOpenWorldEffectStateV1; recipeKey: string; quantity: number; locationKey: string }): TextOpenWorldCraftingAuthorizationV1
  assertAuthorization(input: { state: TextOpenWorldEffectStateV1; authorization: TextOpenWorldCraftingAuthorizationV1 }): void
  applyAuthorization(input: {
    beforeState: TextOpenWorldEffectStateV1
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldCraftingAuthorizationV1
    claimKey: string
    effectKey: string
  }): void
}

export function createTextOpenWorldCraftingCatalogV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
  parsedModules?: TextOpenWorldParsedModulesV1,
): TextOpenWorldCraftingCatalogV1 {
  const modules = parsedModules ?? parseTextOpenWorldModulesV1(value)
  const recipes = new Map(modules.crafting.recipes.map(recipe => [recipe.key, recipe]))

  const project = ({ state }: { state: TextOpenWorldEffectStateV1 }): TextOpenWorldCraftingProjectionV1[] => modules.crafting.recipes.map(recipe => {
    const known = state.inventory.knownRecipeKeys.includes(recipe.key)
    const atRequiredStation = recipe.stationLocationKeys.length === 0 || recipe.stationLocationKeys.includes(state.map.currentLocationKey)
    const materialMaximum = maximumMaterialQuantity(modules, state, recipe)
    const outputMaximum = maximumOutputQuantity(modules, state, recipe)
    const maximumCraftableQuantity = Math.min(materialMaximum, outputMaximum, maximumUnitBoundQuantity(modules, recipe))
    const unavailableReasons: TextOpenWorldCraftingProjectionV1['unavailableReasons'] = []
    if (!known) unavailableReasons.push('recipe-unknown')
    if (!atRequiredStation) unavailableReasons.push('wrong-station')
    if (materialMaximum < 1) unavailableReasons.push('materials-insufficient')
    if (outputMaximum < 1) unavailableReasons.push('output-capacity')
    return {
      recipe: structuredClone(recipe), known, atRequiredStation, maximumCraftableQuantity,
      available: unavailableReasons.length === 0 && maximumCraftableQuantity >= 1,
      unavailableReasons,
    }
  })

  const prepare = (input: { state: TextOpenWorldEffectStateV1; recipeKey: string; quantity: number; locationKey: string }): TextOpenWorldCraftingAuthorizationV1 => {
    if (modules.crafting.sourceVersion !== 2) fail(new SfProjectCopyText("/source_ad37ca289f693847cc2e2c09",'旧Crafting Release没有正式制作运行合同'))
    const recipe = recipes.get(input.recipeKey) ?? fail(((sfDetailP03)=>new SfProjectCopyText("/source_bbdfd3142e1e50c2e1c8db74",`配方不存在:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(input.recipeKey)))
    const requestedQuantity = quantity(input.quantity, modules.crafting.rules.maximumBatchQuantity)
    if (input.locationKey !== input.state.map.currentLocationKey) fail(new SfProjectCopyText("/source_0ae57c0c78a62bd6409c066d",'制作地点与玩家当前位置不一致'))
    const projection = project({ state: input.state }).find(item => item.recipe.key === recipe.key)!
    if (!projection.known) fail(((sfDetailP04)=>new SfProjectCopyText("/source_6199fb15b8431fa627debaea",`尚未学习配方:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(recipe.key)))
    if (!projection.atRequiredStation) fail(((sfDetailP05)=>new SfProjectCopyText("/source_0f91016c83d80a00c04a6f47",`当前地点不能制作配方:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(recipe.key)))
    if (requestedQuantity > projection.maximumCraftableQuantity) fail(((sfDetailP06)=>new SfProjectCopyText("/source_144d17cb0a318be762f716a5",`制作数量超过当前材料或产出容量:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(projection.maximumCraftableQuantity)))
    const totalUnits = [...recipe.ingredients, ...recipe.outputs]
      .reduce((sum, item) => sum + item.quantity * requestedQuantity, 0)
    if (totalUnits > modules.crafting.rules.maximumTotalItemUnitsPerAction) fail(new SfProjectCopyText("/source_0c066e65838fc776a86acda2",'制作物品单位数超过单次事件上限'))
    const timeCostMinutes = recipe.timeCostMinutes * requestedQuantity
    if (!Number.isSafeInteger(timeCostMinutes) || !Number.isSafeInteger(input.state.time.worldMinute + timeCostMinutes)) fail(new SfProjectCopyText("/source_276dbce749f619e29661b858",'制作耗时会导致世界时间溢出'))
    return {
      kind: 'crafting', recipeKey: recipe.key, quantity: requestedQuantity,
      locationKey: input.locationKey, baseWorldMinute: input.state.time.worldMinute, timeCostMinutes,
      ingredients: recipe.ingredients.map(ingredient => {
        const beforeQuantity = itemCount(modules, input.state, ingredient.itemKey)
        const consumedQuantity = ingredient.quantity * requestedQuantity
        return { itemKey: ingredient.itemKey, quantity: consumedQuantity, beforeQuantity, afterQuantity: beforeQuantity - consumedQuantity }
      }),
      outputs: recipe.outputs.map(output => {
        const beforeQuantity = itemCount(modules, input.state, output.itemKey)
        const producedQuantity = output.quantity * requestedQuantity
        return { itemKey: output.itemKey, quantity: producedQuantity, beforeQuantity, afterQuantity: beforeQuantity + producedQuantity }
      }),
    }
  }

  const assertAuthorization = (input: { state: TextOpenWorldEffectStateV1; authorization: TextOpenWorldCraftingAuthorizationV1 }) => {
    const expected = prepare({
      state: input.state,
      recipeKey: input.authorization.recipeKey,
      quantity: input.authorization.quantity,
      locationKey: input.authorization.locationKey,
    })
    if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(input.authorization)) fail(new SfProjectCopyText("/source_673dcfa02810d14926435f71",'制作授权与当前状态或冻结配方不一致'))
  }

  const applyAuthorization: TextOpenWorldCraftingCatalogV1['applyAuthorization'] = input => {
    assertAuthorization({ state: input.beforeState, authorization: input.authorization })
    input.authorization.ingredients.forEach(ingredient => {
      if (ingredient.afterQuantity === 0) delete input.state.inventory.stackQuantities[ingredient.itemKey]
      else input.state.inventory.stackQuantities[ingredient.itemKey] = ingredient.afterQuantity
    })
    let instanceOrdinal = 1
    input.authorization.outputs.forEach(output => {
      const item = modules.items.items.find(candidate => candidate.key === output.itemKey)!
      if (item.stackPolicy === 'stacked') input.state.inventory.stackQuantities[output.itemKey] = output.afterQuantity
      else {
        for (let ordinal = 1; ordinal <= output.quantity; ordinal += 1) {
          const instanceId = createTextOpenWorldItemInstanceIdV1({
            appliedClaimCount: input.state.appliedClaimKeys.length,
            effectKey: input.effectKey,
            ordinal: instanceOrdinal,
          })
          if (input.state.inventory.itemInstances[instanceId]) fail(((sfDetailP07)=>new SfProjectCopyText("/source_8158bd74d4c268581a068cb9",`制作物品实例ID冲突:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(instanceId)))
          input.state.inventory.itemInstances[instanceId] = { itemKey: output.itemKey, acquiredByClaimKey: input.claimKey, stateTags: ['new'] }
          instanceOrdinal += 1
        }
      }
    })
    input.state.time.worldMinute += input.authorization.timeCostMinutes
  }

  return { project, prepare, assertAuthorization, applyAuthorization }
}
