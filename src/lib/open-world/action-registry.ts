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

function fail(message: string): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_eca89149804f817c2267789a", `[text-open-world-actions] ${sfErrorP0}`, {p0: sfErrorP0}))(`${(message)}`) }

function stableKey(value: unknown, label: string): string {
  if (typeof value !== 'string' || !STABLE_KEY.test(value)) fail(`${label}无效`)
  return value
}

function finiteInteger(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || Number(value) < 0) fail(`${label}必须是非负安全整数`)
  return Number(value)
}
function finiteNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) fail(`${label}必须是非负有限数`)
  return value
}

function uniqueKeys(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) fail(`${label}必须是数组`)
  const parsed = value.map((item, index) => stableKey(item, `${label}[${index}]`))
  if (new Set(parsed).size !== parsed.length) fail(`${label}不能重复`)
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
  if (!value || typeof value !== 'object') fail('projection context无效')
  if (value.actorKey !== 'player' && value.actorKey !== 'system') fail('actorKey必须为player或system')
  const currentLocationKey = stableKey(value.currentLocationKey, 'currentLocationKey')
  if (!modules.world.locations.some(item => item.key === currentLocationKey)) fail('currentLocationKey不在Release中')
  const playerHealth = finiteNumber(value.playerHealth, 'playerHealth')
  const combatStatus = value.combatStatus == null ? null : value.combatStatus
  if (combatStatus != null && !['active', 'victory', 'defeat', 'escaped'].includes(combatStatus)) fail('combatStatus无效')
  const combatEncounterKey = value.combatEncounterKey == null ? null : stableKey(value.combatEncounterKey, 'combatEncounterKey')
  if (combatEncounterKey != null && !modules.combat.encounters.some(encounter => encounter.key === combatEncounterKey)) fail('combatEncounterKey不在Release中')
  const combatPhase = value.combatPhase == null ? null : value.combatPhase
  if (combatPhase != null && !['started', 'round-start', 'actor-turn', 'action-resolved', 'round-end', 'terminal'].includes(combatPhase)) fail('combatPhase无效')
  const activeCombatantKey = value.activeCombatantKey == null ? null : stableKey(value.activeCombatantKey, 'activeCombatantKey')
  const learnedSkillKeys = uniqueKeys(value.learnedSkillKeys ?? [], 'learnedSkillKeys')
  const skillKeys = new Set(modules.progression.skills.map(skill => skill.key))
  learnedSkillKeys.forEach(skillKey => { if (!skillKeys.has(skillKey)) fail(`learnedSkillKeys引用未知技能:${skillKey}`) })
  const skillResource = finiteNumber(value.skillResource ?? 0, 'skillResource')
  const reachedEndingKey = value.reachedEndingKey == null
    ? null
    : stableKey(value.reachedEndingKey, 'reachedEndingKey')
  if (reachedEndingKey != null && !modules.narrative.endings.some(ending => ending.key === reachedEndingKey)) {
    fail('reachedEndingKey不在Release中')
  }
  const combatSkillCooldownRemainingTurnsBySkillKey: Record<string, number> = {}
  for (const [skillKey, turns] of Object.entries(value.combatSkillCooldownRemainingTurnsBySkillKey ?? {})) {
    if (!skillKeys.has(stableKey(skillKey, 'combat skill cooldown key'))) fail(`战斗冷却引用未知技能:${skillKey}`)
    combatSkillCooldownRemainingTurnsBySkillKey[skillKey] = finiteInteger(turns, `combat skill cooldown.${skillKey}`)
  }
  const knownRecipeKeys = uniqueKeys(value.knownRecipeKeys ?? [], 'knownRecipeKeys')
  const recipeKeys = new Set(modules.crafting.recipes.map(recipe => recipe.key))
  knownRecipeKeys.forEach(recipeKey => { if (!recipeKeys.has(recipeKey)) fail(`knownRecipeKeys引用未知配方:${recipeKey}`) })
  const inventoryQuantities: Record<string, number> = {}
  const itemKeys = new Set(modules.items.items.map(item => item.key))
  for (const [itemKey, itemQuantity] of Object.entries(value.inventoryQuantities ?? {})) {
    if (!itemKeys.has(stableKey(itemKey, 'inventoryQuantities itemKey'))) fail(`inventoryQuantities引用未知物品:${itemKey}`)
    inventoryQuantities[itemKey] = finiteInteger(itemQuantity, `inventoryQuantities.${itemKey}`)
  }
  const removableInventoryQuantities: Record<string, number> = {}
  for (const [itemKey, itemQuantity] of Object.entries(value.removableInventoryQuantities ?? inventoryQuantities)) {
    if (!itemKeys.has(stableKey(itemKey, 'removableInventoryQuantities itemKey'))) fail(`removableInventoryQuantities引用未知物品:${itemKey}`)
    const quantity = finiteInteger(itemQuantity, `removableInventoryQuantities.${itemKey}`)
    if (quantity > (inventoryQuantities[itemKey] ?? 0)) fail(`removableInventoryQuantities超过库存总量:${itemKey}`)
    if (quantity > 0) removableInventoryQuantities[itemKey] = quantity
  }
  const conditionKeys = new Set(modules.actions.conditions.map(item => item.key))
  const conditionResults: TextOpenWorldActionProjectionContextV1['conditionResults'] = {}
  for (const [conditionKey, result] of Object.entries(value.conditionResults ?? {})) {
    stableKey(conditionKey, 'conditionResults key')
    if (!conditionKeys.has(conditionKey)) fail(`conditionResults引用未知条件:${conditionKey}`)
    if (!result || typeof result !== 'object' || typeof result.satisfied !== 'boolean'
      || (result.publicReason != null && (typeof result.publicReason !== 'string' || result.publicReason.length > 1000))) {
      fail(`conditionResults.${conditionKey}无效`)
    }
    conditionResults[conditionKey] = { satisfied: result.satisfied, publicReason: result.publicReason?.trim() || null }
  }
  const edgeKeys = new Set(modules.world.edges.map(item => item.key))
  const openEdgeKeys = uniqueKeys(value.openEdgeKeys ?? [], 'openEdgeKeys')
  openEdgeKeys.forEach(edgeKey => { if (!edgeKeys.has(edgeKey)) fail(`openEdgeKeys引用未知道路:${edgeKey}`) })
  const fastTravelPointKeys = new Set(modules.world.fastTravelPoints.map(item => item.key))
  const unlockedFastTravelPointKeys = uniqueKeys(value.unlockedFastTravelPointKeys ?? [], 'unlockedFastTravelPointKeys')
  unlockedFastTravelPointKeys.forEach(pointKey => { if (!fastTravelPointKeys.has(pointKey)) fail(`unlockedFastTravelPointKeys引用未知快速旅行点:${pointKey}`) })
  const completedOnceActionKeys = uniqueKeys(value.completedOnceActionKeys, 'completedOnceActionKeys')
  const actionKeys = new Set(modules.actions.actions.map(item => item.key))
  completedOnceActionKeys.forEach(actionKey => { if (!actionKeys.has(actionKey)) fail(`completedOnceActionKeys引用未知Action:${actionKey}`) })
  const cooldownUntilWorldMinuteByActionKey: Record<string, number> = {}
  for (const [actionKey, until] of Object.entries(value.cooldownUntilWorldMinuteByActionKey ?? {})) {
    stableKey(actionKey, 'cooldown actionKey')
    if (!actionKeys.has(actionKey)) fail(`cooldown引用未知Action:${actionKey}`)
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
    if (!questKeys.has(parsedDefinitionKey)) fail(`任务实例映射引用未知定义:${parsedDefinitionKey}`)
    questDefinitionKeyByInstanceKey[instanceKey] = parsedDefinitionKey
  }
  const questStatusByInstanceKey = { ...(value.questStatusByInstanceKey ?? {}) }
  for (const [instanceKey, status] of Object.entries(questStatusByInstanceKey)) {
    stableKey(instanceKey, 'questStatusByInstanceKey.instanceKey')
    if (!['locked', 'available', 'revealed', 'accepted', 'active', 'suspended', 'completed', 'failed', 'expired', 'abandoned', 'withdrawn'].includes(status)) fail(`任务实例状态无效:${instanceKey}`)
  }
  const questStageKeyByInstanceKey: Record<string, string | null> = {}
  const questStageKeys = new Set(modules.quests.stages.map(item => item.key))
  for (const [instanceKey, stageKey] of Object.entries(value.questStageKeyByInstanceKey ?? {})) {
    stableKey(instanceKey, 'questStageKeyByInstanceKey.instanceKey')
    if (stageKey != null && !questStageKeys.has(stableKey(stageKey, `questStageKeyByInstanceKey.${instanceKey}`))) fail(`任务实例Stage映射引用未知定义:${stageKey}`)
    questStageKeyByInstanceKey[instanceKey] = stageKey
  }
  const questObjectiveStatusByInstanceKey: TextOpenWorldActionProjectionContextV1['questObjectiveStatusByInstanceKey'] = {}
  for (const [instanceKey, statuses] of Object.entries(value.questObjectiveStatusByInstanceKey ?? {})) {
    stableKey(instanceKey, 'questObjectiveStatusByInstanceKey.instanceKey')
    const parsed: Record<string, 'inactive' | 'active' | 'completed' | 'failed'> = {}
    for (const [objectiveKey, status] of Object.entries(statuses ?? {})) {
      if (!modules.quests.objectives.some(item => item.key === stableKey(objectiveKey, `questObjectiveStatusByInstanceKey.${instanceKey}.objectiveKey`))) fail(`任务目标状态引用未知Objective:${objectiveKey}`)
      if (!['inactive', 'active', 'completed', 'failed'].includes(status)) fail(`任务目标状态无效:${instanceKey}:${objectiveKey}`)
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
  if (pinnedQuestInstanceKeys.length > 3) fail('pinnedQuestInstanceKeys最多3个')
  if (primaryTrackedQuestInstanceKey && !questDefinitionKeyByInstanceKey[primaryTrackedQuestInstanceKey]) fail('主追踪任务实例不存在')
  if (primaryTrackedQuestInstanceKey && pinnedQuestInstanceKeys.includes(primaryTrackedQuestInstanceKey)) fail('主追踪任务不能同时钉选')
  pinnedQuestInstanceKeys.forEach(instanceKey => { if (!questDefinitionKeyByInstanceKey[instanceKey]) fail(`钉选任务实例不存在:${instanceKey}`) })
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
          && removableQuantity(cost.payload.itemKey) < cost.payload.quantity) unavailableReasons.push({ code: 'item-unavailable', message: '交付前需卸下所需装备，并保留足够的可交付实例。', conditionKey: null })
      }
      const defeated = context.playerHealth === 0 || context.combatStatus === 'defeat'
      const modernCombatAction = modules.actions.version >= 10
        && ['combat-basic-attack', 'combat-skill', 'combat-item', 'escape'].includes(action.category)
      const legacyCombatAction = modules.actions.version < 10 && ['continue-combat', 'escape'].includes(action.category)
      if (context.actorKey === 'player' && context.reachedEndingKey != null) {
        unavailableReasons.push({
          code: 'ending-reached',
          message: '这条时间线已经抵达结局；你仍可查看记录、存档，或从结局前存档建立分支。',
          conditionKey: null,
        })
      }
      if (context.actorKey === 'player' && defeated && !['respawn', 'load-branch'].includes(action.category)) unavailableReasons.push({ code: 'defeated', message: '战败后只能选择战前重试、读档或复活点恢复。', conditionKey: null })
      if (action.category === 'respawn' && context.combatStatus !== 'defeat') unavailableReasons.push({ code: 'combat-state', message: '只有战败后才能在复活点恢复。', conditionKey: null })
      const allowedDuringCombat = modules.actions.version >= 10
        ? ['combat-basic-attack', 'combat-skill', 'combat-item', 'escape']
        : ['continue-combat', 'escape', 'use']
      if (context.actorKey === 'player' && !defeated && context.combatStatus === 'active' && !allowedDuringCombat.includes(action.category)) unavailableReasons.push({ code: 'combat-state', message: '战斗中只能选择普通攻击、技能、战斗道具或逃跑。', conditionKey: null })
      if ((modernCombatAction || legacyCombatAction) && context.combatStatus !== 'active') unavailableReasons.push({ code: 'combat-state', message: '当前没有进行中的战斗。', conditionKey: null })
      if (modernCombatAction && (context.combatPhase !== 'actor-turn' || context.activeCombatantKey !== 'player')) unavailableReasons.push({ code: 'combat-state', message: '当前不是玩家的行动回合。', conditionKey: null })
      if (action.category === 'combat-enemy-skill' && (context.combatStatus !== 'active' || context.combatPhase !== 'actor-turn' || context.activeCombatantKey === 'player')) unavailableReasons.push({ code: 'combat-state', message: '当前不是敌人的行动回合。', conditionKey: null })
      if (action.actorScope !== context.actorKey) unavailableReasons.push({ code: 'actor-scope', message: '当前操作者不能执行该行动。', conditionKey: null })
      if (action.locationKeys.length && !action.locationKeys.includes(context.currentLocationKey)) unavailableReasons.push({ code: 'wrong-location', message: '该行动不能在当前位置执行。', conditionKey: null })
      for (const conditionKey of action.requirementConditionKeys) {
        const result = context.conditionResults[conditionKey]
        if (!result) unavailableReasons.push({ code: 'condition-unknown', message: '行动条件尚未完成校验。', conditionKey })
        else if (!result.satisfied) unavailableReasons.push({ code: 'condition-failed', message: result.publicReason || '当前条件不允许执行该行动。', conditionKey })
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
        if (modules.actions.version >= 18 && !finalQuest) unavailableReasons.push({
          code: 'scene-unavailable',
          message: '最终选择尚未绑定到可核验的主线收束场景。',
          conditionKey: null,
        })
        const hasUnclaimedMainlineReward = modules.actions.version >= 18
          && finalQuest?.type === 'mainline'
          && finalQuest.rewardContractKey != null
          && Object.entries(context.questDefinitionKeyByInstanceKey).some(([instanceKey, definitionKey]) => (
            definitionKey === finalQuest.key
            && context.questStatusByInstanceKey[instanceKey] === 'completed'
            && context.questRewardClaimKeyByInstanceKey[instanceKey] == null
          ))
        if (hasUnclaimedMainlineReward) unavailableReasons.push({
          code: 'reward-unclaimed',
          message: '请先领取已完成的主线任务奖励，再作出最终选择。',
          conditionKey: null,
        })
      }
      if (action.repeatPolicy === 'once' && context.completedOnceActionKeys.includes(action.key)) unavailableReasons.push({ code: 'once-consumed', message: '该行动已经执行过。', conditionKey: null })
      const cooldownUntil = context.cooldownUntilWorldMinuteByActionKey[action.key] ?? 0
      const cooldownRemainingMinutes = Math.max(0, cooldownUntil - context.worldMinute)
      if (action.repeatPolicy === 'cooldown' && cooldownRemainingMinutes > 0) unavailableReasons.push({ code: 'cooldown', message: `该行动还需等待${cooldownRemainingMinutes}分钟。`, conditionKey: null })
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
          unavailableReasons.push({
            code: 'scene-unavailable',
            message: '该任务行动所属场景当前不可用。',
            conditionKey: null,
          })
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
          unavailableReasons.push({ code: 'route-closed', message: '这条道路当前不能通行。', conditionKey: null })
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
        if (eligibleTargetKeys.length && !validTargetKeys.length) unavailableReasons.push({ code: 'route-closed', message: '当前没有通往已解锁地点的开放路线。', conditionKey: null })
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
          unavailableReasons.push({ code: 'item-unavailable', message: '当前没有足够的未装备物品可执行该行动。', conditionKey: null })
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
          unavailableReasons.push({ code: 'recipe-unavailable', message: '该配方尚未学习。', conditionKey: null })
          validTargetKeys = []
        }
        if (recipe && recipe.ingredients.some(ingredient => (context.inventoryQuantities[ingredient.itemKey] ?? 0) < ingredient.quantity)) {
          unavailableReasons.push({ code: 'materials-insufficient', message: '当前材料不足以制作该配方。', conditionKey: null })
          validTargetKeys = []
        }
        if (recipe && recipe.outputs.some(output => {
          const item = modules.items.items.find(candidate => candidate.key === output.itemKey)!
          const before = context.inventoryQuantities[output.itemKey] ?? 0
          return item.stackPolicy === 'stacked' ? before + output.quantity > item.maximumStack! : item.unique && before > 0
        })) {
          unavailableReasons.push({ code: 'item-unavailable', message: '背包无法容纳该配方的产物。', conditionKey: null })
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
        if (!validTargetKeys.length) unavailableReasons.push({ code: 'item-unavailable', message: '当前没有可使用的该战斗道具。', conditionKey: null })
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
        if (!skill?.available) unavailableReasons.push({ code: 'skill-unavailable', message: `技能当前不可用：${skill?.unavailableReasons.join('、') || '定义无效'}`, conditionKey: null })
      }
      if (action.category === 'escape' && context.combatEncounterKey) {
        const encounter = modules.combat.encounters.find(item => item.key === context.combatEncounterKey)
        if (!encounter?.escapePolicy.allowed) unavailableReasons.push({ code: 'combat-state', message: '该遭遇不允许逃跑。', conditionKey: null })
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
          unavailableReasons.push({ code: 'item-unavailable', message: '当前没有未装备的该物品实例。', conditionKey: null })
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
      if (action.targetScope !== 'none' && validTargetKeys.length === 0) unavailableReasons.push({ code: 'no-valid-target', message: '当前没有可作用的目标。', conditionKey: null })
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
    if (!availability) fail(`Action不存在:${actionKey}`)
    if (!availability.available) fail(`Action不可用:${availability.unavailableReasons.map(item => item.code).join(',')}`)
    const targetKey = input.targetKey == null ? null : stableKey(input.targetKey, 'targetKey')
    if (availability.targetScope === 'none' && targetKey != null) fail('无目标Action不能提交targetKey')
    if (availability.targetScope !== 'none' && (targetKey == null || !availability.validTargetKeys.includes(targetKey))) fail('targetKey不在Action可用目标中')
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
      if (command.actorKey !== input.context.actorKey) fail('Command操作者与Action投影上下文不一致')
      const rawTargetKey = command.payload.targetKey
      if (rawTargetKey !== undefined && rawTargetKey !== null && typeof rawTargetKey !== 'string') fail('Command payload.targetKey无效')
      return resolve({ actionKey: command.actionKey, targetKey: rawTargetKey ?? null, context: input.context })
    },
  }
}
