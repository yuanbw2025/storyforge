import { actionReason } from './action-reason'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldActionAvailabilityV1,
  TextOpenWorldActionCatalogEntryV1,
  TextOpenWorldActionProjectionContextV1,
  TextOpenWorldCommandEnvelopeV1,
  TextOpenWorldEffectDefinitionV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldResolvedActionV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'
import { parseTextOpenWorldCommandEnvelopeV1 } from './command-contract'
import { createTextOpenWorldConditionCatalogV1 } from './condition-dsl'
import { createTextOpenWorldEffectCatalogV1 } from './effect-dsl'
import { planTextOpenWorldRouteFromModulesV1 } from './map-topology'
import {
  textOpenWorldSceneQuestInstanceKeysV1,
  textOpenWorldSceneEligibleV1,
} from './scene-eligibility'
import { createTextOpenWorldSkillCatalogV1 } from './skills'

const STABLE_KEY = /^[a-z][a-z0-9._:-]{0,199}$/

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_eca89149804f817c2267789a", `[text-open-world-actions] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

function stableKey(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !STABLE_KEY.test(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP0}无效`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value
}

function finiteInteger(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isSafeInteger(value) || Number(value) < 0) fail(((sfDetailP02)=>new SfProjectCopyText("/source_4abc549f37292879e25678e7",`${sfDetailP02}必须是非负安全整数`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return Number(value)
}
function finiteNumber(value: unknown, label: string | SfProjectCopyFragment): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) fail(((sfDetailP03)=>new SfProjectCopyText("/source_c26dcdd15910e08a7f0ccd68",`${sfDetailP03}必须是非负有限数`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}

function uniqueKeys(value: unknown, label: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_0e03bfb7411bb2074bf88bc0",`${sfDetailP04}必须是数组`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  const parsed = value.map((item, index) => stableKey(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(parsed).size !== parsed.length) fail(((sfDetailP05)=>new SfProjectCopyText("/source_7f039c11a031e6ab37de339b",`${sfDetailP05}不能重复`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return parsed
}

function buildEntries(modules: TextOpenWorldParsedModulesV1): TextOpenWorldActionCatalogEntryV1[] {
  return modules.actions.actions.map(action => ({
    action: structuredClone(action),
    consumers: {
      fixedChoiceKeys: modules.narrative.fixedChoices.filter(item => item.actionKey === action.key).map(item => item.key),
      questObjectiveKeys: modules.quests.objectives.filter(item => item.actionKeys.includes(action.key)).map(item => item.key),
      randomEventKeys: modules.director.randomEvents.filter(item => item.actionKeys.includes(action.key)).map(item => item.key),
      tutorialKeys: modules.presentation.tutorials.filter(item => item.triggerActionKey === action.key).map(item => item.key),
    },
  }))
}

function parseContext(value: TextOpenWorldActionProjectionContextV1, modules: TextOpenWorldParsedModulesV1): TextOpenWorldActionProjectionContextV1 {
  if (!value || typeof value !== 'object') fail(new SfProjectCopyText("/source_8a49ee320a4387d1dcaf0b75",'projection context无效'))
  if (value.actorKey !== 'player' && value.actorKey !== 'system') fail(new SfProjectCopyText("/source_7c9f5925535a3f78bd5b6d2c",'actorKey必须为player或system'))
  const currentLocationKey = stableKey(value.currentLocationKey, 'currentLocationKey')
  if (!modules.world.locations.some(item => item.key === currentLocationKey)) fail(new SfProjectCopyText("/source_2bf696e3638217df11ad9cb8",'currentLocationKey不在Release中'))
  const playerHealth = finiteNumber(value.playerHealth, 'playerHealth')
  const combatStatus = value.combatStatus == null ? null : value.combatStatus
  if (combatStatus != null && !['active', 'victory', 'defeat', 'escaped'].includes(combatStatus)) fail(new SfProjectCopyText("/source_2143dcda63dd64df1acaa407",'combatStatus无效'))
  const combatEncounterKey = value.combatEncounterKey == null ? null : stableKey(value.combatEncounterKey, 'combatEncounterKey')
  if (combatEncounterKey != null && !modules.combat.encounters.some(encounter => encounter.key === combatEncounterKey)) fail(new SfProjectCopyText("/source_0ac0ca7d6d2ba440844c7363",'combatEncounterKey不在Release中'))
  const combatPhase = value.combatPhase == null ? null : value.combatPhase
  if (combatPhase != null && !['started', 'round-start', 'actor-turn', 'action-resolved', 'round-end', 'terminal'].includes(combatPhase)) fail(new SfProjectCopyText("/source_d50eabdb26e47d62e5b285eb",'combatPhase无效'))
  const activeCombatantKey = value.activeCombatantKey == null ? null : stableKey(value.activeCombatantKey, 'activeCombatantKey')
  const learnedSkillKeys = uniqueKeys(value.learnedSkillKeys ?? [], 'learnedSkillKeys')
  const skillKeys = new Set(modules.progression.skills.map(skill => skill.key))
  learnedSkillKeys.forEach(skillKey => { if (!skillKeys.has(skillKey)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_092b9c660a48ced7e1a71317",`learnedSkillKeys引用未知技能:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(skillKey))) })
  const skillResource = finiteNumber(value.skillResource ?? 0, 'skillResource')
  const reachedEndingKey = value.reachedEndingKey == null
    ? null
    : stableKey(value.reachedEndingKey, 'reachedEndingKey')
  if (reachedEndingKey != null && !modules.narrative.endings.some(ending => ending.key === reachedEndingKey)) {
    fail(new SfProjectCopyText("/source_97e9035d789aae2b64cc24d8",'reachedEndingKey不在Release中'))
  }
  const combatSkillCooldownRemainingTurnsBySkillKey: Record<string, number> = {}
  for (const [skillKey, turns] of Object.entries(value.combatSkillCooldownRemainingTurnsBySkillKey ?? {})) {
    if (!skillKeys.has(stableKey(skillKey, new SfProjectCopyText("/source_2327426708dfa5b43dad4f47",'combat skill cooldown key')))) fail(((sfDetailP07)=>new SfProjectCopyText("/source_95c910740583f83c9de98eaa",`战斗冷却引用未知技能:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(skillKey)))
    combatSkillCooldownRemainingTurnsBySkillKey[skillKey] = finiteInteger(turns, ((sfDetailP08)=>new SfProjectCopyText("/source_1222b1519834354f18894259",`combat skill cooldown.${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(skillKey)))
  }
  const knownRecipeKeys = uniqueKeys(value.knownRecipeKeys ?? [], 'knownRecipeKeys')
  const recipeKeys = new Set(modules.crafting.recipes.map(recipe => recipe.key))
  knownRecipeKeys.forEach(recipeKey => { if (!recipeKeys.has(recipeKey)) fail(((sfDetailP09)=>new SfProjectCopyText("/source_78c5e2427b906a2b69caa9cb",`knownRecipeKeys引用未知配方:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(recipeKey))) })
  const inventoryQuantities: Record<string, number> = {}
  const itemKeys = new Set(modules.items.items.map(item => item.key))
  for (const [itemKey, itemQuantity] of Object.entries(value.inventoryQuantities ?? {})) {
    if (!itemKeys.has(stableKey(itemKey, new SfProjectCopyText("/source_c1c1aba1f6e5a876841bf1ec",'inventoryQuantities itemKey')))) fail(((sfDetailP010)=>new SfProjectCopyText("/source_c82dea3e596a075dbdfdce68",`inventoryQuantities引用未知物品:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(itemKey)))
    inventoryQuantities[itemKey] = finiteInteger(itemQuantity, `inventoryQuantities.${itemKey}`)
  }
  const removableInventoryQuantities: Record<string, number> = {}
  for (const [itemKey, itemQuantity] of Object.entries(value.removableInventoryQuantities ?? inventoryQuantities)) {
    if (!itemKeys.has(stableKey(itemKey, new SfProjectCopyText("/source_ddbe8bb72b8727b6880b5a49",'removableInventoryQuantities itemKey')))) fail(((sfDetailP011)=>new SfProjectCopyText("/source_c3156148238d636ac6da349f",`removableInventoryQuantities引用未知物品:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(itemKey)))
    const quantity = finiteInteger(itemQuantity, `removableInventoryQuantities.${itemKey}`)
    if (quantity > (inventoryQuantities[itemKey] ?? 0)) fail(((sfDetailP012)=>new SfProjectCopyText("/source_c909f0dcd54a512435f95202",`removableInventoryQuantities超过库存总量:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(itemKey)))
    if (quantity > 0) removableInventoryQuantities[itemKey] = quantity
  }
  const conditionKeys = new Set(modules.actions.conditions.map(item => item.key))
  const conditionResults: TextOpenWorldActionProjectionContextV1['conditionResults'] = {}
  for (const [conditionKey, result] of Object.entries(value.conditionResults ?? {})) {
    stableKey(conditionKey, new SfProjectCopyText("/source_eb864f0932684f6705e48514",'conditionResults key'))
    if (!conditionKeys.has(conditionKey)) fail(((sfDetailP013)=>new SfProjectCopyText("/source_306a56c8f005c3a895762ddf",`conditionResults引用未知条件:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(conditionKey)))
    if (!result || typeof result !== 'object' || typeof result.satisfied !== 'boolean'
      || (result.publicReason != null && (typeof result.publicReason !== 'string' || result.publicReason.length > 1000))) {
      fail(((sfDetailP014)=>new SfProjectCopyText("/source_3441d349c61d03c9aebc02d1",`conditionResults.${sfDetailP014}无效`,{p0:sfDetailP014}))(sfCopyParameter(conditionKey)))
    }
    conditionResults[conditionKey] = { satisfied: result.satisfied, publicReason: result.publicReason?.trim() || null }
  }
  const edgeKeys = new Set(modules.world.edges.map(item => item.key))
  const openEdgeKeys = uniqueKeys(value.openEdgeKeys ?? [], 'openEdgeKeys')
  openEdgeKeys.forEach(edgeKey => { if (!edgeKeys.has(edgeKey)) fail(((sfDetailP015)=>new SfProjectCopyText("/source_caac118bf5d0b64d83bb9b2d",`openEdgeKeys引用未知道路:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(edgeKey))) })
  const fastTravelPointKeys = new Set(modules.world.fastTravelPoints.map(item => item.key))
  const unlockedFastTravelPointKeys = uniqueKeys(value.unlockedFastTravelPointKeys ?? [], 'unlockedFastTravelPointKeys')
  unlockedFastTravelPointKeys.forEach(pointKey => { if (!fastTravelPointKeys.has(pointKey)) fail(((sfDetailP016)=>new SfProjectCopyText("/source_a86e2a20b7d37e0bd8e4d23f",`unlockedFastTravelPointKeys引用未知快速旅行点:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(pointKey))) })
  const completedOnceActionKeys = uniqueKeys(value.completedOnceActionKeys, 'completedOnceActionKeys')
  const actionKeys = new Set(modules.actions.actions.map(item => item.key))
  completedOnceActionKeys.forEach(actionKey => { if (!actionKeys.has(actionKey)) fail(((sfDetailP017)=>new SfProjectCopyText("/source_bc0cf72df0d9987a56253fa6",`completedOnceActionKeys引用未知Action:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(actionKey))) })
  const cooldownUntilWorldMinuteByActionKey: Record<string, number> = {}
  for (const [actionKey, until] of Object.entries(value.cooldownUntilWorldMinuteByActionKey ?? {})) {
    stableKey(actionKey, new SfProjectCopyText("/source_2188e61f252af95f632da967",'cooldown actionKey'))
    if (!actionKeys.has(actionKey)) fail(((sfDetailP018)=>new SfProjectCopyText("/source_617c336f33724148fa96020c",`cooldown引用未知Action:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(actionKey)))
    cooldownUntilWorldMinuteByActionKey[actionKey] = finiteInteger(until, `cooldown.${actionKey}`)
  }
  const validTargetKeysByScope: TextOpenWorldActionProjectionContextV1['validTargetKeysByScope'] = {}
  for (const scope of ['actor', 'location', 'item', 'quest', 'vendor', 'encounter', 'combatant', 'recipe'] as const) {
    if (value.validTargetKeysByScope?.[scope] != null) validTargetKeysByScope[scope] = uniqueKeys(value.validTargetKeysByScope[scope], `validTargetKeysByScope.${scope}`)
  }
  const questDefinitionKeyByInstanceKey: Record<string, string> = {}
  const questKeys = new Set(modules.quests.quests.map(item => item.key))
  for (const [instanceKey, definitionKey] of Object.entries(value.questDefinitionKeyByInstanceKey ?? {})) {
    stableKey(instanceKey, 'questDefinitionKeyByInstanceKey.instanceKey')
    const parsedDefinitionKey = stableKey(definitionKey, `questDefinitionKeyByInstanceKey.${instanceKey}`)
    if (!questKeys.has(parsedDefinitionKey)) fail(((sfDetailP019)=>new SfProjectCopyText("/source_bdaf5e8db929e8f4286aa3d5",`任务实例映射引用未知定义:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(parsedDefinitionKey)))
    questDefinitionKeyByInstanceKey[instanceKey] = parsedDefinitionKey
  }
  const questStatusByInstanceKey = { ...(value.questStatusByInstanceKey ?? {}) }
  for (const [instanceKey, status] of Object.entries(questStatusByInstanceKey)) {
    stableKey(instanceKey, 'questStatusByInstanceKey.instanceKey')
    if (!['locked', 'available', 'revealed', 'accepted', 'active', 'suspended', 'completed', 'failed', 'expired', 'abandoned', 'withdrawn'].includes(status)) fail(((sfDetailP020)=>new SfProjectCopyText("/source_8d235a39ed151e764a175e72",`任务实例状态无效:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(instanceKey)))
  }
  const questStageKeyByInstanceKey: Record<string, string | null> = {}
  const questStageKeys = new Set(modules.quests.stages.map(item => item.key))
  for (const [instanceKey, stageKey] of Object.entries(value.questStageKeyByInstanceKey ?? {})) {
    stableKey(instanceKey, 'questStageKeyByInstanceKey.instanceKey')
    if (stageKey != null && !questStageKeys.has(stableKey(stageKey, `questStageKeyByInstanceKey.${instanceKey}`))) fail(((sfDetailP021)=>new SfProjectCopyText("/source_f23fba5fe6d96a37d09102b7",`任务实例Stage映射引用未知定义:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(stageKey)))
    questStageKeyByInstanceKey[instanceKey] = stageKey
  }
  const questObjectiveStatusByInstanceKey: TextOpenWorldActionProjectionContextV1['questObjectiveStatusByInstanceKey'] = {}
  for (const [instanceKey, statuses] of Object.entries(value.questObjectiveStatusByInstanceKey ?? {})) {
    stableKey(instanceKey, 'questObjectiveStatusByInstanceKey.instanceKey')
    const parsed: Record<string, 'inactive' | 'active' | 'completed' | 'failed'> = {}
    for (const [objectiveKey, status] of Object.entries(statuses ?? {})) {
      if (!modules.quests.objectives.some(item => item.key === stableKey(objectiveKey, `questObjectiveStatusByInstanceKey.${instanceKey}.objectiveKey`))) fail(((sfDetailP022)=>new SfProjectCopyText("/source_053b130d09890f2ba061b033",`任务目标状态引用未知Objective:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(objectiveKey)))
      if (!['inactive', 'active', 'completed', 'failed'].includes(status)) fail(((sfDetailP023,sfDetailP1)=>new SfProjectCopyText("/source_912f8cb025f30a65acecca68",`任务目标状态无效:${sfDetailP023}:${sfDetailP1}`,{p0:sfDetailP023,p1:sfDetailP1}))(sfCopyParameter(instanceKey),sfCopyParameter(objectiveKey)))
      parsed[objectiveKey] = status
    }
    questObjectiveStatusByInstanceKey[instanceKey] = parsed
  }
  const questRewardClaimKeyByInstanceKey: Record<string, string | null> = {}
  for (const [instanceKey, claimKey] of Object.entries(value.questRewardClaimKeyByInstanceKey ?? {})) {
    stableKey(instanceKey, 'questRewardClaimKeyByInstanceKey.instanceKey')
    questRewardClaimKeyByInstanceKey[instanceKey] = claimKey == null ? null : stableKey(claimKey, `questRewardClaimKeyByInstanceKey.${instanceKey}`)
  }
  const questDeadlineWorldMinuteByInstanceKey: Record<string, number | null> = {}
  for (const [instanceKey, deadline] of Object.entries(value.questDeadlineWorldMinuteByInstanceKey ?? {})) {
    stableKey(instanceKey, 'questDeadlineWorldMinuteByInstanceKey.instanceKey')
    questDeadlineWorldMinuteByInstanceKey[instanceKey] = deadline == null ? null : finiteInteger(deadline, `questDeadlineWorldMinuteByInstanceKey.${instanceKey}`)
  }
  const primaryTrackedQuestInstanceKey = value.primaryTrackedQuestInstanceKey == null
    ? null
    : stableKey(value.primaryTrackedQuestInstanceKey, 'primaryTrackedQuestInstanceKey')
  const pinnedQuestInstanceKeys = uniqueKeys(value.pinnedQuestInstanceKeys ?? [], 'pinnedQuestInstanceKeys')
  if (pinnedQuestInstanceKeys.length > 3) fail(new SfProjectCopyText("/source_148a7bc1b76ea26b69fc1689",'pinnedQuestInstanceKeys最多3个'))
  if (primaryTrackedQuestInstanceKey && !questDefinitionKeyByInstanceKey[primaryTrackedQuestInstanceKey]) fail(new SfProjectCopyText("/source_36275224906e66e03b6c2982",'主追踪任务实例不存在'))
  if (primaryTrackedQuestInstanceKey && pinnedQuestInstanceKeys.includes(primaryTrackedQuestInstanceKey)) fail(new SfProjectCopyText("/source_d442be8a11f814923c1605fd",'主追踪任务不能同时钉选'))
  pinnedQuestInstanceKeys.forEach(instanceKey => { if (!questDefinitionKeyByInstanceKey[instanceKey]) fail(((sfDetailP024)=>new SfProjectCopyText("/source_4127f95bf33dbb7bfc953a98",`钉选任务实例不存在:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(instanceKey))) })
  return {
    actorKey: value.actorKey,
    currentLocationKey,
    worldMinute: finiteInteger(value.worldMinute, 'worldMinute'),
    playerHealth,
    combatStatus,
    combatEncounterKey,
    combatPhase,
    activeCombatantKey,
    learnedSkillKeys,
    skillResource,
    combatSkillCooldownRemainingTurnsBySkillKey,
    reachedEndingKey,
    knownRecipeKeys,
    inventoryQuantities,
    removableInventoryQuantities,
    conditionResults,
    openEdgeKeys,
    unlockedFastTravelPointKeys,
    completedOnceActionKeys,
    cooldownUntilWorldMinuteByActionKey,
    validTargetKeysByScope,
    questDefinitionKeyByInstanceKey,
    questStatusByInstanceKey,
    questStageKeyByInstanceKey,
    questObjectiveStatusByInstanceKey,
    questRewardClaimKeyByInstanceKey,
    questDeadlineWorldMinuteByInstanceKey,
    primaryTrackedQuestInstanceKey,
    pinnedQuestInstanceKeys,
  }
}

export interface TextOpenWorldActionRegistryV1 {
  list(): TextOpenWorldActionCatalogEntryV1[]
  get(actionKey: string): TextOpenWorldActionCatalogEntryV1 | null
  project(context: TextOpenWorldActionProjectionContextV1): TextOpenWorldActionAvailabilityV1[]
  resolve(input: {
    actionKey: string
    targetKey: string | null
    context: TextOpenWorldActionProjectionContextV1
  }): TextOpenWorldResolvedActionV1
  resolveCommand(input: {
    command: TextOpenWorldCommandEnvelopeV1 | unknown
    context: TextOpenWorldActionProjectionContextV1
  }): TextOpenWorldResolvedActionV1
}

export function createTextOpenWorldActionRegistryV1(value: TextOpenWorldRuntimePackageV1 | string | unknown): TextOpenWorldActionRegistryV1 {
  createTextOpenWorldConditionCatalogV1(value)
  createTextOpenWorldEffectCatalogV1(value)
  const modules = parseTextOpenWorldModulesV1(value)
  const entries = buildEntries(modules)
  const byKey = new Map(entries.map(entry => [entry.action.key, entry]))
  const effectByKey = new Map(modules.actions.effects.map(effect => [effect.key, effect]))
  const narrativeV2 = modules.narrative.version === 2 ? modules.narrative : null
  const skillCatalog = createTextOpenWorldSkillCatalogV1(value)
  const cloneEntry = (entry: TextOpenWorldActionCatalogEntryV1) => structuredClone(entry)

  const project = (rawContext: TextOpenWorldActionProjectionContextV1): TextOpenWorldActionAvailabilityV1[] => {
    const context = parseContext(rawContext, modules)
    return entries.map(entry => {
      const action = entry.action
      const unavailableReasons: TextOpenWorldActionAvailabilityV1['unavailableReasons'] = []
      const removableQuantity = (itemKey: string) => context.removableInventoryQuantities?.[itemKey] ?? 0
      if (modules.actions.version >= 20) for (const effectKey of action.costEffectKeys) {
        const cost = effectByKey.get(effectKey)
        if (cost?.operation === 'remove-item' && cost.payload.reason === 'fulfillment'
          && modules.items.items.find(item => item.key === cost.payload.itemKey)?.stackPolicy === 'instanced'
          && removableQuantity(cost.payload.itemKey) < cost.payload.quantity) unavailableReasons.push(actionReason({ code: 'item-unavailable', message: new SfProjectCopyText('/source_5445e2706dc3492096e39a7e', '交付前需卸下所需装备，并保留足够的可交付实例。'), conditionKey: null }))
      }
      const defeated = context.playerHealth === 0 || context.combatStatus === 'defeat'
      const modernCombatAction = modules.actions.version >= 10
        && ['combat-basic-attack', 'combat-skill', 'combat-item', 'escape'].includes(action.category)
      const legacyCombatAction = modules.actions.version < 10 && ['continue-combat', 'escape'].includes(action.category)
      if (context.actorKey === 'player' && context.reachedEndingKey != null) {
        unavailableReasons.push(actionReason({
          code: 'ending-reached',
          message: new SfProjectCopyText('/source_4b76f385a9f60e7126252bfc', '这条时间线已经抵达结局；你仍可查看记录、存档，或从结局前存档建立分支。'),
          conditionKey: null,
        }))
      }
      if (context.actorKey === 'player' && defeated && !['respawn', 'load-branch'].includes(action.category)) unavailableReasons.push(actionReason({ code: 'defeated', message: new SfProjectCopyText('/source_58b4eb8b03f9c5008b004782', '战败后只能选择战前重试、读档或复活点恢复。'), conditionKey: null }))
      if (action.category === 'respawn' && context.combatStatus !== 'defeat') unavailableReasons.push(actionReason({ code: 'combat-state', message: new SfProjectCopyText('/source_8723e5efdf508b3dc577f6e9', '只有战败后才能在复活点恢复。'), conditionKey: null }))
      const allowedDuringCombat = modules.actions.version >= 10
        ? ['combat-basic-attack', 'combat-skill', 'combat-item', 'escape']
        : ['continue-combat', 'escape', 'use']
      if (context.actorKey === 'player' && !defeated && context.combatStatus === 'active' && !allowedDuringCombat.includes(action.category)) unavailableReasons.push(actionReason({ code: 'combat-state', message: new SfProjectCopyText('/source_401b5a445ec3f9ef7d7680f6', '战斗中只能选择普通攻击、技能、战斗道具或逃跑。'), conditionKey: null }))
      if ((modernCombatAction || legacyCombatAction) && context.combatStatus !== 'active') unavailableReasons.push(actionReason({ code: 'combat-state', message: new SfProjectCopyText('/source_7a98333f8d501e90310a51f0', '当前没有进行中的战斗。'), conditionKey: null }))
      if (modernCombatAction && (context.combatPhase !== 'actor-turn' || context.activeCombatantKey !== 'player')) unavailableReasons.push(actionReason({ code: 'combat-state', message: new SfProjectCopyText('/source_c6fd3ef0d9e19e68fb69a2c1', '当前不是玩家的行动回合。'), conditionKey: null }))
      if (action.category === 'combat-enemy-skill' && (context.combatStatus !== 'active' || context.combatPhase !== 'actor-turn' || context.activeCombatantKey === 'player')) unavailableReasons.push(actionReason({ code: 'combat-state', message: new SfProjectCopyText('/source_3a90f46b8b4b73cd548016a4', '当前不是敌人的行动回合。'), conditionKey: null }))
      if (action.actorScope !== context.actorKey) unavailableReasons.push(actionReason({ code: 'actor-scope', message: new SfProjectCopyText('/source_9a0c76e599510a59a1231a5f', '当前操作者不能执行该行动。'), conditionKey: null }))
      if (action.locationKeys.length && !action.locationKeys.includes(context.currentLocationKey)) unavailableReasons.push(actionReason({ code: 'wrong-location', message: new SfProjectCopyText('/source_e5268d0fe9e20922af4e7099', '该行动不能在当前位置执行。'), conditionKey: null }))
      for (const conditionKey of action.requirementConditionKeys) {
        const result = context.conditionResults[conditionKey]
        if (!result) unavailableReasons.push(actionReason({ code: 'condition-unknown', message: new SfProjectCopyText('/source_b0d259632a750cbb886ab396', '行动条件尚未完成校验。'), conditionKey }))
        else if (!result.satisfied) unavailableReasons.push(actionReason({ code: 'condition-failed', message: result.publicReason || new SfProjectCopyText('/source_315caee86240752fe221c368', '当前条件不允许执行该行动。'), conditionKey }))
      }
      const reachesEnding = action.successEffectKeys.some(effectKey => (
        effectByKey.get(effectKey)?.operation === 'reach-ending'
      ))
      if (context.actorKey === 'player' && reachesEnding) {
        const ownerQuestKeys = [...new Set((narrativeV2?.scenes ?? [])
          .filter(scene => scene.sourceKind === 'quest-resolution'
            && scene.questKey != null
            && scene.actionKeys.includes(action.key))
          .map(scene => scene.questKey!))]
        const finalQuest = ownerQuestKeys.length === 1
          ? modules.quests.quests.find(quest => quest.key === ownerQuestKeys[0]) ?? null
          : null
        if (modules.actions.version >= 18 && !finalQuest) unavailableReasons.push(actionReason({
          code: 'scene-unavailable',
          message: new SfProjectCopyText('/source_7d5b21d21b3c9e005c173dc3', '最终选择尚未绑定到可核验的主线收束场景。'),
          conditionKey: null,
        }))
        const hasUnclaimedMainlineReward = modules.actions.version >= 18
          && finalQuest?.type === 'mainline'
          && finalQuest.rewardContractKey != null
          && Object.entries(context.questDefinitionKeyByInstanceKey).some(([instanceKey, definitionKey]) => (
            definitionKey === finalQuest.key
            && context.questStatusByInstanceKey[instanceKey] === 'completed'
            && context.questRewardClaimKeyByInstanceKey[instanceKey] == null
          ))
        if (hasUnclaimedMainlineReward) unavailableReasons.push(actionReason({
          code: 'reward-unclaimed',
          message: new SfProjectCopyText('/source_d1e521a1a2b2b354a21bd05d', '请先领取已完成的主线任务奖励，再作出最终选择。'),
          conditionKey: null,
        }))
      }
      if (action.repeatPolicy === 'once' && context.completedOnceActionKeys.includes(action.key)) unavailableReasons.push(actionReason({ code: 'once-consumed', message: new SfProjectCopyText('/source_0c7b531b4a32254b5d143689', '该行动已经执行过。'), conditionKey: null }))
      const cooldownUntil = context.cooldownUntilWorldMinuteByActionKey[action.key] ?? 0
      const cooldownRemainingMinutes = Math.max(0, cooldownUntil - context.worldMinute)
      if (action.repeatPolicy === 'cooldown' && cooldownRemainingMinutes > 0) unavailableReasons.push(actionReason({ code: 'cooldown', message: ((p0) => new SfProjectCopyText('/source_cf023977605e3303a31971bf', `该行动还需等待${p0}分钟。`, { p0 }))(sfCopyParameter(cooldownRemainingMinutes)), conditionKey: null }))
      const owningScenes = narrativeV2?.scenes.filter(scene => scene.actionKeys.includes(action.key)) ?? []
      // Scene ownership constrains player quest decisions, including fallback
      // requirement Actions whose category is observe but whose target is a
      // Quest. It must not constrain generic inventory, equipment, crafting or
      // transaction Actions merely referenced by an Objective for story flavor.
      const sceneExclusivePlayerAction = action.actorScope === 'player'
        && owningScenes.length > 0
        && (action.targetScope === 'quest' || action.category === 'quest-action')
      const eligibleOwningScenes = narrativeV2 && sceneExclusivePlayerAction
        ? owningScenes.filter(scene => textOpenWorldSceneEligibleV1({
          scene,
          modules: {
            narrative: narrativeV2,
            actions: modules.actions,
            actors: modules.actors,
          },
          context,
        }))
        : []
      if (sceneExclusivePlayerAction && eligibleOwningScenes.length === 0) {
          unavailableReasons.push(actionReason({
            code: 'scene-unavailable',
            message: new SfProjectCopyText('/source_850ff67c893aaf2f75282789', '该任务行动所属场景当前不可用。'),
            conditionKey: null,
          }))
      }
      const transitionDefinitionsForTarget = action.targetScope === 'quest'
        ? [...action.costEffectKeys, ...action.successEffectKeys]
          .map(effectKey => effectByKey.get(effectKey))
          .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'transition-quest' }> => effect?.operation === 'transition-quest')
        : []
      const protectedRevealDefinitionKey = modules.actions.version >= 18
        && action.category === 'quest-action'
        && action.actorScope === 'system'
        && transitionDefinitionsForTarget.length === 2
        && transitionDefinitionsForTarget[0]!.payload.status === 'available'
        && transitionDefinitionsForTarget[0]!.payload.stageKey === null
        && transitionDefinitionsForTarget[1]!.payload.status === 'revealed'
        && transitionDefinitionsForTarget[1]!.payload.stageKey === null
        && transitionDefinitionsForTarget[0]!.payload.questKey === transitionDefinitionsForTarget[1]!.payload.questKey
        && action.key === `action.reveal.${transitionDefinitionsForTarget[0]!.payload.questKey}`
        ? transitionDefinitionsForTarget[0]!.payload.questKey
        : null
      // Locked instances remain absent from the ordinary player target scope.
      // Only the canonical v18 system reveal Action receives a private view of
      // every quest instance so it can persist locked -> available -> revealed.
      let validTargetKeys = protectedRevealDefinitionKey
        ? Object.keys(context.questDefinitionKeyByInstanceKey)
        : action.targetScope === 'none' ? [] : [...(context.validTargetKeysByScope[action.targetScope] ?? [])]
      if (sceneExclusivePlayerAction && action.targetScope === 'quest') {
        const eligibleQuestInstanceKeys = new Set(eligibleOwningScenes.flatMap(scene => (
          textOpenWorldSceneQuestInstanceKeysV1(scene, context, modules.actions)
        )))
        validTargetKeys = validTargetKeys.filter(instanceKey => eligibleQuestInstanceKeys.has(instanceKey))
      }
      if (action.targetScope === 'actor' && action.category === 'talk') {
        if (narrativeV2) {
          // ChoiceContracts freeze a concrete actor for generated dialogue, but
          // RuntimePackage v1 does not carry that production-only row. Recover
          // the same governed binding from the frozen P9 Actor scene instead of
          // guessing from every actor who happens to be present at the location.
          const actorKeys = new Set(narrativeV2.scenes
            .filter(scene => scene.sourceKind === 'actor-dialogue'
              && scene.actorKey != null
              && scene.actionKeys.includes(action.key))
            .map(scene => scene.actorKey!))
          validTargetKeys = validTargetKeys.filter(actorKey => actorKeys.has(actorKey))
        } else if (modules.actions.version === 14 && action.key.startsWith('action.talk.')) {
          // The last pre-P9 compiler froze one talk Action per Actor using this
          // stable key. Preserve that deterministic target in Narrative v1;
          // malformed or older generic keys retain their original projection.
          const actorKey = action.key.slice('action.talk.'.length)
          if (modules.actors.actors.some(actor => actor.key === actorKey)) {
            validTargetKeys = validTargetKeys.filter(candidate => candidate === actorKey)
          }
        }
      }
      if (action.targetScope === 'encounter' && action.category === 'start-combat') {
        // A start-combat Action is owned by the encounter frozen in its start
        // Effect. Nearby encounters are valid scope members, not interchangeable
        // targets for this specific Action.
        const start = action.successEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'start-combat' | 'initialize-combat' }> => (
            effect?.operation === 'start-combat' || effect?.operation === 'initialize-combat'
          ))
        validTargetKeys = start
          ? validTargetKeys.filter(encounterKey => encounterKey === start.payload.encounterKey)
          : []
      }
      if (action.targetScope === 'location' && action.category === 'travel') {
        const start = action.successEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'start-travel' }> => effect?.operation === 'start-travel')
        if (!start || !context.openEdgeKeys.includes(start.payload.edgeKey)) {
          unavailableReasons.push(actionReason({ code: 'route-closed', message: new SfProjectCopyText('/source_45bbaacd198d56b5d7cfc135', '这条道路当前不能通行。'), conditionKey: null }))
          validTargetKeys = []
        } else validTargetKeys = validTargetKeys.filter(locationKey => locationKey === start.payload.destinationLocationKey)
      } else if (action.targetScope === 'location' && action.category === 'fast-travel') {
        const unlockedLocationKeys = new Set(modules.world.fastTravelPoints
          .filter(point => context.unlockedFastTravelPointKeys.includes(point.key))
          .map(point => point.locationKey)
          .filter(locationKey => locationKey !== context.currentLocationKey))
        const eligibleTargetKeys = validTargetKeys.filter(locationKey => unlockedLocationKeys.has(locationKey))
        validTargetKeys = eligibleTargetKeys.filter(locationKey => planTextOpenWorldRouteFromModulesV1({
          modules,
          fromLocationKey: context.currentLocationKey,
          destinationLocationKey: locationKey,
          openEdgeKeys: context.openEdgeKeys,
        }) != null)
        if (eligibleTargetKeys.length && !validTargetKeys.length) unavailableReasons.push(actionReason({ code: 'route-closed', message: new SfProjectCopyText('/source_c16715ef927c98d53301baf1', '当前没有通往已解锁地点的开放路线。'), conditionKey: null }))
      } else if (action.targetScope === 'location') {
        validTargetKeys = validTargetKeys.filter(locationKey => locationKey === context.currentLocationKey)
      }
      if (action.targetScope === 'item' && ['use', 'drop', 'sell'].includes(action.category) && !(modules.actions.version >= 13 && action.category === 'sell')) {
        const reason = action.category === 'use' ? 'consume' : action.category
        const removal = action.costEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find(effect => effect?.operation === 'remove-item' && effect.payload.reason === reason)
        const boundTargetWasPresent = removal?.operation === 'remove-item' && validTargetKeys.includes(removal.payload.itemKey)
        validTargetKeys = removal?.operation === 'remove-item'
          ? validTargetKeys.filter(itemKey => itemKey === removal.payload.itemKey
            && removableQuantity(itemKey) >= removal.payload.quantity)
          : []
        if (boundTargetWasPresent && removal?.operation === 'remove-item'
          && removableQuantity(removal.payload.itemKey) < removal.payload.quantity) {
          unavailableReasons.push(actionReason({ code: 'item-unavailable', message: new SfProjectCopyText('/source_c6647cf10b392886219a81ec', '当前没有足够的未装备物品可执行该行动。'), conditionKey: null }))
        }
      }
      if (action.targetScope === 'vendor' && ['buy', 'sell'].includes(action.category) && modules.actions.version >= 13) {
        const marker = action.successEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-transaction' }> => effect?.operation === 'perform-transaction')
        validTargetKeys = marker?.operation === 'perform-transaction' && marker.payload.kind === action.category
          ? validTargetKeys.filter(vendorKey => vendorKey === marker.payload.vendorKey)
          : []
      }
      if (action.targetScope === 'recipe' && action.category === 'craft') {
        const marker = action.successEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-crafting' }> => effect?.operation === 'perform-crafting')
        const recipe = marker ? modules.crafting.recipes.find(item => item.key === marker.payload.recipeKey) : null
        validTargetKeys = recipe ? validTargetKeys.filter(recipeKey => recipeKey === recipe.key) : []
        if (recipe && !context.knownRecipeKeys.includes(recipe.key)) {
          unavailableReasons.push(actionReason({ code: 'recipe-unavailable', message: new SfProjectCopyText('/source_d51d36560150c24f5f6b1521', '该配方尚未学习。'), conditionKey: null }))
          validTargetKeys = []
        }
        if (recipe && recipe.ingredients.some(ingredient => (context.inventoryQuantities[ingredient.itemKey] ?? 0) < ingredient.quantity)) {
          unavailableReasons.push(actionReason({ code: 'materials-insufficient', message: new SfProjectCopyText('/source_32bc451bdaaeb4a5ff7fb7e0', '当前材料不足以制作该配方。'), conditionKey: null }))
          validTargetKeys = []
        }
        if (recipe && recipe.outputs.some(output => {
          const item = modules.items.items.find(candidate => candidate.key === output.itemKey)!
          const before = context.inventoryQuantities[output.itemKey] ?? 0
          return item.stackPolicy === 'stacked' ? before + output.quantity > item.maximumStack! : item.unique && before > 0
        })) {
          unavailableReasons.push(actionReason({ code: 'item-unavailable', message: new SfProjectCopyText('/source_7868d1164fae3a7973fb8c97', '背包无法容纳该配方的产物。'), conditionKey: null }))
          validTargetKeys = []
        }
      }
      if (action.targetScope === 'item' && action.category === 'combat-item') {
        const marker = action.successEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-combat-action' }> => effect?.operation === 'perform-combat-action')
        const removal = action.costEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find(effect => effect?.operation === 'remove-item' && effect.payload.reason === 'consume')
        validTargetKeys = marker?.operation === 'perform-combat-action' && marker.payload.itemKey && removal?.operation === 'remove-item'
          ? validTargetKeys.filter(itemKey => itemKey === marker.payload.itemKey && itemKey === removal.payload.itemKey
            && removableQuantity(itemKey) >= removal.payload.quantity)
          : []
        if (!validTargetKeys.length) unavailableReasons.push(actionReason({ code: 'item-unavailable', message: new SfProjectCopyText('/source_51bdd5e3f077b97cb6849d09', '当前没有可使用的该战斗道具。'), conditionKey: null }))
      }
      if (['combat-basic-attack', 'combat-skill'].includes(action.category)) {
        const marker = action.successEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-combat-action' }> => effect?.operation === 'perform-combat-action')
        const skillKey = marker?.operation === 'perform-combat-action' ? marker.payload.skillKey : null
        const skill = skillKey ? skillCatalog.project({
          learnedSkillKeys: context.learnedSkillKeys ?? [],
          skillResource: context.skillResource ?? 0,
          cooldownRemainingTurnsBySkillKey: context.combatSkillCooldownRemainingTurnsBySkillKey,
          conditionResults: Object.fromEntries(Object.entries(context.conditionResults).map(([key, result]) => [key, result.satisfied])),
        }).find(item => item.skill.key === skillKey) : null
        if (!skill?.available) unavailableReasons.push(actionReason({ code: 'skill-unavailable', message: ((p0) => new SfProjectCopyText('/source_9a7f8db7246e7c53a7549f04', `技能当前不可用：${p0}`, { p0 }))(sfCopyParameter(skill?.unavailableReasons.join('、') || new SfProjectCopyText('/source_d28c9eaf3fdd652a7a7d9521', '定义无效'))), conditionKey: null }))
      }
      if (action.category === 'escape' && context.combatEncounterKey) {
        const encounter = modules.combat.encounters.find(item => item.key === context.combatEncounterKey)
        if (!encounter?.escapePolicy.allowed) unavailableReasons.push(actionReason({ code: 'combat-state', message: new SfProjectCopyText('/source_a2664320a74a48cbc4caddca', '该遭遇不允许逃跑。'), conditionKey: null }))
      }
      if (action.targetScope === 'item' && ['equip', 'unequip'].includes(action.category)) {
        const equipment = action.successEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find(effect => effect?.operation === `${action.category}-item`)
        const boundTargetWasPresent = (equipment?.operation === 'equip-item' || equipment?.operation === 'unequip-item')
          && validTargetKeys.includes(equipment.payload.itemKey)
        validTargetKeys = equipment?.operation === 'equip-item' || equipment?.operation === 'unequip-item'
          ? validTargetKeys.filter(itemKey => itemKey === equipment.payload.itemKey
            && (action.category !== 'equip' || removableQuantity(itemKey) >= 1))
          : []
        if (action.category === 'equip' && boundTargetWasPresent && equipment?.operation === 'equip-item'
          && removableQuantity(equipment.payload.itemKey) < 1) {
          unavailableReasons.push(actionReason({ code: 'item-unavailable', message: new SfProjectCopyText('/source_7ba76cf3babbce81bb56cd92', '当前没有未装备的该物品实例。'), conditionKey: null }))
        }
      }
      if (action.targetScope === 'actor' && (action.category === 'attack-actor' || action.category === 'actor-state-action')) {
        const actorStateEffect = action.successEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'change-actor-state' }> => effect?.operation === 'change-actor-state')
        validTargetKeys = actorStateEffect
          ? validTargetKeys.filter(actorKey => actorKey === actorStateEffect.payload.actorKey)
          : []
      }
      if (action.targetScope === 'actor' && ['steal', 'deceive', 'crime'].includes(action.category)) {
        const crime = modules.relationships.crimeActions.find(item => item.actionKey === action.key)
        validTargetKeys = crime ? validTargetKeys.filter(actorKey => actorKey === crime.targetActorKey) : []
      }
      if (action.targetScope === 'quest' && ['accept-quest', 'restart-quest', 'abandon-quest', 'quest-action'].includes(action.category)) {
        const transitionDefinitions = transitionDefinitionsForTarget
        const questKeys = new Set(transitionDefinitions.map(effect => effect.payload.questKey))
        validTargetKeys = questKeys.size === 1
          ? validTargetKeys.filter(instanceKey => context.questDefinitionKeyByInstanceKey[instanceKey] === [...questKeys][0])
          : []
        if (action.category === 'accept-quest') validTargetKeys = validTargetKeys.filter(instanceKey => context.questStatusByInstanceKey[instanceKey] === 'revealed')
        if (action.category === 'restart-quest') validTargetKeys = validTargetKeys.filter(instanceKey => (
          context.questStatusByInstanceKey[instanceKey] === 'abandoned'
        ))
        if (action.category === 'abandon-quest') {
          const abandonedStageKey = transitionDefinitions[0]?.payload.stageKey ?? null
          validTargetKeys = validTargetKeys.filter(instanceKey => (
            ['revealed', 'accepted', 'active', 'suspended'].includes(context.questStatusByInstanceKey[instanceKey])
            && context.questStageKeyByInstanceKey[instanceKey] === abandonedStageKey
          ))
        }
        if (action.category === 'quest-action') {
          const ownerStage = modules.quests.stages.find(stage => stage.completionActionKey === action.key)
          if (ownerStage) {
            const requiredObjectiveKeys = ownerStage.objectiveKeys.filter(objectiveKey => !modules.quests.objectives.find(objective => objective.key === objectiveKey)!.optional)
            validTargetKeys = validTargetKeys.filter(instanceKey => (
              context.questStatusByInstanceKey[instanceKey] === 'active'
              && context.questStageKeyByInstanceKey[instanceKey] === ownerStage.key
              && requiredObjectiveKeys.every(objectiveKey => context.questObjectiveStatusByInstanceKey[instanceKey]?.[objectiveKey] === 'completed')
            ))
          } else {
            const reveal = protectedRevealDefinitionKey
            const expiration = transitionDefinitions.length === 1 && transitionDefinitions[0].payload.status === 'expired'
              ? transitionDefinitions[0]
              : null
            const permanentFailure = transitionDefinitions.length === 1 && transitionDefinitions[0].payload.status === 'failed'
              ? transitionDefinitions[0]
              : null
            validTargetKeys = reveal
              ? validTargetKeys.filter(instanceKey => (
                  context.questDefinitionKeyByInstanceKey[instanceKey] === reveal
                  && context.questStatusByInstanceKey[instanceKey] === 'locked'
                  && context.questStageKeyByInstanceKey[instanceKey] === null
                ))
              : expiration
              ? validTargetKeys.filter(instanceKey => (
                  ['revealed', 'accepted', 'active', 'suspended', 'abandoned'].includes(context.questStatusByInstanceKey[instanceKey])
                  && context.questStageKeyByInstanceKey[instanceKey] === expiration.payload.stageKey
                  && context.worldMinute >= (context.questDeadlineWorldMinuteByInstanceKey[instanceKey] ?? Number.MAX_SAFE_INTEGER)
                ))
              : permanentFailure
              ? validTargetKeys.filter(instanceKey => (
                  context.questStatusByInstanceKey[instanceKey] === 'active'
                  && context.questStageKeyByInstanceKey[instanceKey] === permanentFailure.payload.stageKey
                ))
              : []
          }
        }
      }
      if (action.targetScope === 'quest' && action.category === 'objective-action') {
        const completion = action.successEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'complete-objective' }> => effect?.operation === 'complete-objective')
        const objective = completion ? modules.quests.objectives.find(item => item.key === completion.payload.objectiveKey) : null
        const stage = objective ? modules.quests.stages.find(item => item.key === objective.stageKey) : null
        validTargetKeys = objective && stage
          ? validTargetKeys.filter(instanceKey => (
              context.questDefinitionKeyByInstanceKey[instanceKey] === stage.questKey
              && context.questStatusByInstanceKey[instanceKey] === 'active'
              && context.questStageKeyByInstanceKey[instanceKey] === stage.key
              && context.questObjectiveStatusByInstanceKey[instanceKey]?.[objective.key] === 'active'
            ))
          : []
      }
      if (action.targetScope === 'quest' && action.category === 'claim-reward') {
        const quest = modules.quests.quests.find(item => item.claimActionKey === action.key)
        validTargetKeys = quest
          ? validTargetKeys.filter(instanceKey => (
              context.questDefinitionKeyByInstanceKey[instanceKey] === quest.key
              && context.questStatusByInstanceKey[instanceKey] === 'completed'
              && context.questRewardClaimKeyByInstanceKey[instanceKey] == null
            ))
          : []
      }
      if (action.targetScope === 'quest' && (action.category === 'track' || action.category === 'untrack')) {
        const trackingEffect = action.successEffectKeys.map(effectKey => effectByKey.get(effectKey))
          .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'track-quest' | 'untrack-quest' }> => effect?.operation === 'track-quest' || effect?.operation === 'untrack-quest')
        if (!trackingEffect) validTargetKeys = []
        else if (action.category === 'track' && trackingEffect.payload.slot === 'primary') {
          validTargetKeys = validTargetKeys.filter(instanceKey => (
            ['revealed', 'accepted', 'active', 'suspended'].includes(context.questStatusByInstanceKey[instanceKey])
            && context.primaryTrackedQuestInstanceKey !== instanceKey
          ))
        } else if (action.category === 'track') {
          validTargetKeys = context.pinnedQuestInstanceKeys.length >= 3 ? [] : validTargetKeys.filter(instanceKey => (
            ['revealed', 'accepted', 'active', 'suspended'].includes(context.questStatusByInstanceKey[instanceKey])
            && context.primaryTrackedQuestInstanceKey !== instanceKey
            && !context.pinnedQuestInstanceKeys.includes(instanceKey)
          ))
        } else if (trackingEffect.payload.slot === 'primary') {
          validTargetKeys = context.primaryTrackedQuestInstanceKey ? [context.primaryTrackedQuestInstanceKey] : []
        } else validTargetKeys = [...context.pinnedQuestInstanceKeys]
      }
      if (action.targetScope !== 'none' && validTargetKeys.length === 0) unavailableReasons.push(actionReason({ code: 'no-valid-target', message: new SfProjectCopyText('/source_97ac3c6afd5ab4a88e7637e6', '当前没有可作用的目标。'), conditionKey: null }))
      return {
        ...cloneEntry(entry),
        available: unavailableReasons.length === 0,
        unavailableReasons,
        targetScope: action.targetScope,
        validTargetKeys,
        confirmationRequired: action.confirmationPolicy !== 'never',
        cooldownRemainingMinutes,
      }
    })
  }

  const resolve = (input: {
    actionKey: string
    targetKey: string | null
    context: TextOpenWorldActionProjectionContextV1
  }): TextOpenWorldResolvedActionV1 => {
    const actionKey = stableKey(input.actionKey, 'actionKey')
    const availability = project(input.context).find(item => item.action.key === actionKey)
    if (!availability) fail(((sfDetailP025)=>new SfProjectCopyText("/source_6529ec8f0497b976829e3052",`Action不存在:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(actionKey)))
    if (!availability.available) fail(((sfDetailP026)=>new SfProjectCopyText("/source_dc20b25b339bf3cefd487998",`Action不可用:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(availability.unavailableReasons.map(item => item.code).join(','))))
    const targetKey = input.targetKey == null ? null : stableKey(input.targetKey, 'targetKey')
    if (availability.targetScope === 'none' && targetKey != null) fail(new SfProjectCopyText("/source_55acd3592ed9b9d3c6090e7d",'无目标Action不能提交targetKey'))
    if (availability.targetScope !== 'none' && (targetKey == null || !availability.validTargetKeys.includes(targetKey))) fail(new SfProjectCopyText("/source_7140027bda225645ca3cdeb2",'targetKey不在Action可用目标中'))
    return { entry: cloneEntry(availability), targetKey, confirmationRequired: availability.confirmationRequired }
  }

  return {
    list: () => entries.map(cloneEntry),
    get: actionKey => {
      const entry = byKey.get(stableKey(actionKey, 'actionKey'))
      return entry ? cloneEntry(entry) : null
    },
    project,
    resolve,
    resolveCommand: input => {
      const command = parseTextOpenWorldCommandEnvelopeV1(input.command)
      if (command.actorKey !== input.context.actorKey) fail(new SfProjectCopyText("/source_3b66adebcc252edd7a367b60",'Command操作者与Action投影上下文不一致'))
      const rawTargetKey = command.payload.targetKey
      if (rawTargetKey !== undefined && rawTargetKey !== null && typeof rawTargetKey !== 'string') fail(new SfProjectCopyText("/source_1e93b2b28856a092d5e83048",'Command payload.targetKey无效'))
      return resolve({ actionKey: command.actionKey, targetKey: rawTargetKey ?? null, context: input.context })
    },
  }
}
