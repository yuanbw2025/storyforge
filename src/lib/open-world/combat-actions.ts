import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  TextOpenWorldCombatActionAuthorizationV1,
  TextOpenWorldCombatActionKindV1,
  TextOpenWorldCombatRuntimeStateV1,
  TextOpenWorldCombatRuntimeStateV2,
  TextOpenWorldCombatTargetResolutionV2,
  TextOpenWorldCombatRecoveryResolutionV2,
  TextOpenWorldCombatResourceResolutionV2,
  TextOpenWorldCombatStatusResolutionV2,
  TextOpenWorldCombatTargetResolutionV1,
  TextOpenWorldEffectDefinitionV1,
  TextOpenWorldEffectStateV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldProgressionModuleV2,
  TextOpenWorldRandomEvidenceV1,
  TextOpenWorldRandomRequestV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { deriveTextOpenWorldEquippedItemKeysV1, deriveTextOpenWorldInventoryQuantitiesV1 } from './inventory'
import { parseTextOpenWorldRandomEvidenceV1 } from './event-contract'
import { parseTextOpenWorldModulesV1 } from './modules'
import {
  deriveTextOpenWorldEquipmentSkillPowerFromModulesV1,
  deriveTextOpenWorldPlayerStatsFromModulesV1,
} from './player-stats'
import { createTextOpenWorldSkillCatalogV1 } from './skills'
import {
  isTextOpenWorldCombatRuntimeStateV1,
  validateTextOpenWorldCombatRuntimeStateV1,
} from './combat-state-machine'
import {
  applyTextOpenWorldCombatStatusV2,
  deriveTextOpenWorldCombatStatusModifiersV2,
  deriveTextOpenWorldPassiveStaticModifiersV2,
  isTextOpenWorldCombatRuntimeStateV2,
  settleTextOpenWorldCombatStatusesAfterTurnV2,
} from './combat-status'

const PLAYER_ACTION_CATEGORIES = new Set(['combat-basic-attack', 'combat-skill', 'combat-item', 'escape'])
const SCALED_COMBAT_ACTION_VERSION = 17

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_fc803f407f321214833b7c60", `[text-open-world-combat-action] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function unique(values: readonly string[]): string[] { return [...new Set(values)] }
function integer(value: number, label: string | SfProjectCopyFragment, minimum = 0, maximum = 1_000_000_000): number {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) fail(((sfDetailP0)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP0}无效`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value
}

type CombatActionInput = {
  state: TextOpenWorldEffectStateV1
  actionKey: string
  targetKey: string | null
  actorKey: 'player' | 'system'
  conditionResults: Record<string, boolean>
  evidence?: TextOpenWorldRandomEvidenceV1[]
}

function performEffect(
  modules: TextOpenWorldParsedModulesV1,
  actionKey: string,
): Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-combat-action' }> {
  const action = modules.actions.actions.find(item => item.key === actionKey) ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_e7de97c165c0ed1745d6407a",`战斗Action不存在:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(actionKey)))
  const effects = [...action.costEffectKeys, ...action.successEffectKeys]
    .map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey) ?? fail(((sfDetailP03)=>new SfProjectCopyText("/source_ed485f9077341df3e28f2084",`战斗Action引用Effect不存在:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(effectKey))))
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-combat-action' }> => effect.operation === 'perform-combat-action')
  if (effects.length !== 1) fail(((sfDetailP04)=>new SfProjectCopyText("/source_5294f02f6ceafdd14d939f4a",`战斗Action必须绑定唯一perform-combat-action Effect:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(actionKey)))
  return effects[0]
}

function combatV10(input: {
  modules: TextOpenWorldParsedModulesV1
  state: TextOpenWorldEffectStateV1
}): TextOpenWorldCombatRuntimeStateV1 | TextOpenWorldCombatRuntimeStateV2 {
  if (input.modules.actions.version < 10) fail(new SfProjectCopyText("/source_49dd44b1ecef34b83c06a106",'旧Action版本没有正式战斗操作合同'))
  const combat = validateTextOpenWorldCombatRuntimeStateV1(input) ?? fail(new SfProjectCopyText("/source_de15089f3951600f0bad2cb6",'当前没有Combat v2战斗'))
  if (combat.status !== 'active' || combat.phase !== 'actor-turn' || combat.turnIndex == null || !combat.activeCombatantKey) fail(new SfProjectCopyText("/source_f61f72c361eff965e46baf5d",'当前不是可提交行动的战斗回合'))
  if (!combat.cooldownUntilRoundBySkillKey || combat.lastAction === undefined
    || combat.enemies.some(enemy => !enemy.cooldownUntilRoundBySkillKey)) fail(new SfProjectCopyText("/source_4e5afeda890d5cf014a9e1d0",'Action v10战斗投影字段缺失'))
  return combat
}

function remainingCooldowns(
  modules: TextOpenWorldParsedModulesV1,
  combat: TextOpenWorldCombatRuntimeStateV1 | TextOpenWorldCombatRuntimeStateV2,
  actorCombatantKey: string,
): Record<string, number> {
  const readyRounds = actorCombatantKey === 'player'
    ? combat.cooldownUntilRoundBySkillKey!
    : combat.enemies.find(enemy => enemy.combatantKey === actorCombatantKey)?.cooldownUntilRoundBySkillKey ?? fail(new SfProjectCopyText("/source_8a678943677da6c2e573d76b",'敌人行动者不存在'))
  return Object.fromEntries(modules.progression.skills.map(skill => [skill.key, Math.max(0, (readyRounds[skill.key] ?? 0) - combat.round)]))
}

function progressionV2(modules: TextOpenWorldParsedModulesV1): TextOpenWorldProgressionModuleV2 {
  if (modules.actions.version < SCALED_COMBAT_ACTION_VERSION || modules.progression.version !== 2 || modules.combat.sourceVersion !== 4) {
    fail(new SfProjectCopyText("/source_73770fde07bfb210092b91a2",'结构化战斗结算必须使用Action v17、Progression v2与Combat v4'))
  }
  return modules.progression
}

function combatV2(state: TextOpenWorldEffectStateV1): TextOpenWorldCombatRuntimeStateV2 {
  if (!isTextOpenWorldCombatRuntimeStateV2(state.combat)) fail(new SfProjectCopyText("/source_314d457bd7092bc3ee4370eb",'Combat v4缺少CombatRuntimeState v2'))
  return state.combat
}

function passiveModifiers(
  modules: TextOpenWorldParsedModulesV1,
  state: TextOpenWorldEffectStateV1,
) {
  return deriveTextOpenWorldPassiveStaticModifiersV2({
    progression: progressionV2(modules),
    learnedSkillKeys: state.player.learnedSkillKeys,
  })
}

function statusModifiers(
  modules: TextOpenWorldParsedModulesV1,
  state: TextOpenWorldEffectStateV1,
  combatantKey: string,
) {
  return deriveTextOpenWorldCombatStatusModifiersV2({
    combat: combatV2(state),
    progression: progressionV2(modules),
    combatantKey,
  })
}

function playerEquipmentSkillPower(modules: TextOpenWorldParsedModulesV1, state: TextOpenWorldEffectStateV1): number {
  return deriveTextOpenWorldEquipmentSkillPowerFromModulesV1({
    modules,
    equippedItemKeyBySlot: deriveTextOpenWorldEquippedItemKeysV1(modules, state.inventory),
  })
}

function structuredSkillPower(input: {
  modules: TextOpenWorldParsedModulesV1
  state: TextOpenWorldEffectStateV1
  actorCombatantKey: string
}): number {
  const status = statusModifiers(input.modules, input.state, input.actorCombatantKey).skillPower
  const passive = input.actorCombatantKey === 'player'
    ? passiveModifiers(input.modules, input.state).skillPower
    : 0
  const equipment = input.actorCombatantKey === 'player'
    ? playerEquipmentSkillPower(input.modules, input.state)
    : 0
  const total = Math.floor(equipment + passive + status)
  if (!Number.isSafeInteger(total) || total < -1_000_000_000 || total > 1_000_000_000) fail(new SfProjectCopyText("/source_2aeabfad9924d52f6dd3c223",'skillPower无效'))
  return total
}

function targetsFor(input: {
  modules: TextOpenWorldParsedModulesV1
  state: TextOpenWorldEffectStateV1
  combat: TextOpenWorldCombatRuntimeStateV1 | TextOpenWorldCombatRuntimeStateV2
  actionKind: TextOpenWorldCombatActionKindV1
  skillKey: string | null
  targetKey: string | null
}): string[] {
  if (input.actionKind === 'escape') return []
  if (input.actionKind === 'item') return ['player']
  const skill = input.modules.progression.skills.find(item => item.key === input.skillKey) ?? fail(((sfDetailP05)=>new SfProjectCopyText("/source_19e376a20580d34f001c317c",`战斗技能不存在:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(String(input.skillKey))))
  const actorCombatantKey = input.combat.activeCombatantKey ?? fail(new SfProjectCopyText("/source_0bd3b063e5f650ef22fb1654",'战斗行动缺少当前行动者'))
  if (skill.target === 'self') {
    if (input.targetKey != null) fail(new SfProjectCopyText("/source_a0595816e34554757997892a",'自身技能不能指定敌人目标'))
    return [actorCombatantKey]
  }
  if (input.actionKind === 'enemy-skill') {
    if (input.targetKey != null) fail(new SfProjectCopyText("/source_5cc76c691868569fb9292f74",'敌方技能不能由命令指定目标'))
    return ['player']
  }
  const aliveEnemies = input.combat.enemies.filter(enemy => !enemy.defeated).map(enemy => enemy.combatantKey)
  if (!aliveEnemies.length) fail(new SfProjectCopyText("/source_be7a9e7ea3122ad0b40eb641",'当前没有可选敌人目标'))
  if (skill.target === 'all-enemies') {
    if (input.targetKey != null) fail(new SfProjectCopyText("/source_1dee55a66acf6ef42589461d",'全体技能不能指定单个敌人目标'))
    return aliveEnemies
  }
  if (!input.targetKey || !aliveEnemies.includes(input.targetKey)) fail(new SfProjectCopyText("/source_58f205489381f13e69142d75",'单体技能缺少存活敌人目标'))
  return [input.targetKey]
}

export function createTextOpenWorldCombatActionCatalogV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
  parsedModules?: TextOpenWorldParsedModulesV1,
) {
  const modules = parsedModules ?? parseTextOpenWorldModulesV1(value)
  const prepareBase = (input: CombatActionInput): TextOpenWorldCombatActionAuthorizationV1 => {
    const combat = combatV10({ modules, state: input.state })
    const action = modules.actions.actions.find(item => item.key === input.actionKey) ?? fail(((sfDetailP06)=>new SfProjectCopyText("/source_6529ec8f0497b976829e3052",`Action不存在:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(input.actionKey)))
    const effect = performEffect(modules, action.key)
    const actionKind = effect.payload.kind
    const playerAction = PLAYER_ACTION_CATEGORIES.has(action.category)
    if (playerAction !== (input.actorKey === 'player') || (input.actorKey === 'system') !== (action.category === 'combat-enemy-skill')) fail(new SfProjectCopyText("/source_ca3e6999e47f753707f49d3d",'战斗Action操作者或类别无效'))
    const beforeActiveCombatantKey = combat.activeCombatantKey ?? fail(new SfProjectCopyText("/source_5c25e5ed4da3630d76e60970",'战斗Action缺少activeCombatantKey'))
    const expectedActorCombatantKey = input.actorKey === 'player' ? 'player' : beforeActiveCombatantKey
    if (combat.activeCombatantKey !== expectedActorCombatantKey) fail(new SfProjectCopyText("/source_9064c8b01a848e5946c807e5",'只能由当前行动者提交战斗Action'))
    if (action.requirementConditionKeys.some(conditionKey => input.conditionResults[conditionKey] !== true)) fail(new SfProjectCopyText("/source_fca5e3daad4071dd105129eb",'战斗Action条件未满足'))
    const beforeTurnIndex = combat.turnIndex ?? fail(new SfProjectCopyText("/source_c16733bfc1f9e58173bee415",'战斗Action缺少turnIndex'))

    let resourceCost = 0
    let cooldownTurns = 0
    if (actionKind === 'basic-attack' || actionKind === 'skill' || actionKind === 'enemy-skill') {
      const skill = modules.progression.skills.find(item => item.key === effect.payload.skillKey) ?? fail(((sfDetailP07)=>new SfProjectCopyText("/source_19e376a20580d34f001c317c",`战斗技能不存在:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(String(effect.payload.skillKey))))
      if (skill.activation !== 'active') fail(new SfProjectCopyText("/source_7215890b4640509aaff78f3d",'战斗不能主动使用被动技能'))
      if (modules.actions.version >= SCALED_COMBAT_ACTION_VERSION) {
        const mechanic = progressionV2(modules).skills.find(item => item.key === skill.key)?.mechanic
          ?? fail(((sfDetailP08)=>new SfProjectCopyText("/source_397da376fbf6aeddbb40af2d",`Progression v2技能机制不存在:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(skill.key)))
        if (actionKind === 'basic-attack' && mechanic.kind !== 'attack') fail(new SfProjectCopyText("/source_0e37b55cc2b5eb7bad7e1268",'普通攻击必须绑定attack机制'))
        if (input.actorKey === 'system' && mechanic.kind === 'resource') fail(new SfProjectCopyText("/source_0c2ddb9d8518dcf620e0b1e5",'resource技能仅允许玩家使用'))
      }
      if (input.actorKey === 'player') {
        const prepared = createTextOpenWorldSkillCatalogV1(value).prepare({
          learnedSkillKeys: input.state.player.learnedSkillKeys,
          skillResource: input.state.player.skillResource,
          cooldownRemainingTurnsBySkillKey: remainingCooldowns(modules, combat, 'player'),
          conditionResults: input.conditionResults,
          skillKey: skill.key,
        })
        resourceCost = prepared.resourceCost
        cooldownTurns = prepared.cooldownTurns
      } else {
        const enemy = combat.enemies.find(item => item.combatantKey === combat.activeCombatantKey) ?? fail(new SfProjectCopyText("/source_a59d2f81b8c29c0cf16bef43",'当前敌人行动者不存在'))
        const definition = modules.combat.enemies.find(item => item.key === enemy.enemyKey)!
        if (!definition.skillKeys.includes(skill.key)) fail(new SfProjectCopyText("/source_8561709ea936682e99023b85",'敌人不能使用未声明技能'))
        if ((enemy.cooldownUntilRoundBySkillKey?.[skill.key] ?? 0) > combat.round) fail(new SfProjectCopyText("/source_34ac86af0e51b7e074156296",'敌人技能仍在冷却'))
        resourceCost = skill.resourceCost
        cooldownTurns = skill.cooldownTurns
      }
    } else if (actionKind === 'item') {
      const itemKey = effect.payload.itemKey ?? fail(new SfProjectCopyText("/source_945ab7457232c650f8b94c03",'战斗道具Action缺少itemKey'))
      const item = modules.items.items.find(candidate => candidate.key === itemKey) ?? fail(((sfDetailP09)=>new SfProjectCopyText("/source_8121addf1ce439128a929236",`战斗道具不存在:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(itemKey)))
      if (!item.consumable || (deriveTextOpenWorldInventoryQuantitiesV1(modules, input.state.inventory)[itemKey] ?? 0) < 1) fail(new SfProjectCopyText("/source_03e9b6b2daa5073da4ecb946",'战斗道具当前不可用'))
      if (input.targetKey !== itemKey) fail(new SfProjectCopyText("/source_3c62402e2e3b409c7be7b0be",'战斗道具命令目标不一致'))
    } else if (actionKind === 'escape') {
      const encounter = modules.combat.encounters.find(item => item.key === combat.encounterKey)!
      if (!encounter.escapePolicy.allowed) fail(new SfProjectCopyText("/source_fd5feefc1cca500c6d0a65f2",'该遭遇不允许逃跑'))
      if (input.targetKey != null) fail(new SfProjectCopyText("/source_8243824e924eb3dcd0f1ee79",'逃跑Action不能指定目标'))
    }

    const effectKeys = unique([...action.costEffectKeys, ...action.successEffectKeys])
    const cooldownUntilRound = combat.round + cooldownTurns
      + (modules.actions.version >= SCALED_COMBAT_ACTION_VERSION ? 1 : 0)
    return {
      kind: 'combat-action', instanceKey: combat.instanceKey, encounterKey: combat.encounterKey,
      actionKey: action.key, actorKey: input.actorKey, actorCombatantKey: expectedActorCombatantKey,
      actionKind, skillKey: effect.payload.skillKey, itemKey: effect.payload.itemKey,
      targetCombatantKeys: targetsFor({ modules, state: input.state, combat, actionKind, skillKey: effect.payload.skillKey, targetKey: input.targetKey }),
      beforePhase: 'actor-turn', beforeRound: combat.round, beforeTurnIndex,
      beforeActiveCombatantKey,
      effectKeys, resourceCost, cooldownTurns, cooldownUntilRound,
      afterSkillResource: input.actorKey === 'player' ? input.state.player.skillResource - resourceCost : input.state.player.skillResource,
    }
  }

  const randomRequestsForBase = (authorization: TextOpenWorldCombatActionAuthorizationV1): TextOpenWorldRandomRequestV1[] => {
    if (modules.actions.version < 11) return []
    const skill = authorization.skillKey
      ? modules.progression.skills.find(item => item.key === authorization.skillKey) ?? fail(((sfDetailP010)=>new SfProjectCopyText("/source_19e376a20580d34f001c317c",`战斗技能不存在:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(authorization.skillKey)))
      : null
    if (!skill || skill.kind !== 'attack') return []
    return authorization.targetCombatantKeys.map(targetCombatantKey => ({
      drawKey: `combat.critical.${authorization.beforeRound}.${authorization.beforeTurnIndex}.${authorization.actorCombatantKey}.${targetCombatantKey}`,
      minimumInclusive: 1,
      maximumInclusive: modules.combat.resolution.criticalRollMaximum,
    }))
  }

  const randomRequestsFor = (input: Omit<CombatActionInput, 'evidence'>): TextOpenWorldRandomRequestV1[] => (
    randomRequestsForBase(prepareBase(input))
  )

  const targetResolutionsFor = (input: {
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldCombatActionAuthorizationV1
    evidence: TextOpenWorldRandomEvidenceV1[]
  }): Array<TextOpenWorldCombatTargetResolutionV1 | TextOpenWorldCombatTargetResolutionV2> => {
    const skillKey = input.authorization.skillKey
    const skill = skillKey ? modules.progression.skills.find(item => item.key === skillKey) ?? fail(((sfDetailP011)=>new SfProjectCopyText("/source_19e376a20580d34f001c317c",`战斗技能不存在:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(skillKey))) : null
    if (!skill || skill.kind !== 'attack') {
      if (input.evidence.length) fail(new SfProjectCopyText("/source_30e793bfe0fd8f71e910845a",'非伤害战斗行动不能包含随机证据'))
      return []
    }
    const skillResolution = modules.combat.skillResolutions.find(item => item.skillKey === skill.key)
      ?? fail(((sfDetailP012)=>new SfProjectCopyText("/source_39c229cbb1e9c98ef14fa4f6",`攻击技能缺少冻结伤害公式:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(skill.key)))
    const requests = randomRequestsForBase(input.authorization)
    if (input.evidence.length !== requests.length) fail(new SfProjectCopyText("/source_6ee136c8ac1becf9df936da6",'战斗随机证据数量不一致'))
    const parsedEvidence = input.evidence.map((item, index) => {
      const evidence = parseTextOpenWorldRandomEvidenceV1(item, `combat.evidence[${index}]`)
      const request = requests[index]
      if (evidence.drawIndex !== index
        || evidence.drawKey !== request.drawKey
        || evidence.minimumInclusive !== request.minimumInclusive
        || evidence.maximumInclusive !== request.maximumInclusive) fail(((sfDetailP013)=>new SfProjectCopyText("/source_ac6e89ab5e8a14d3ca02e110",`战斗随机证据与请求不一致:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(index)))
      return evidence
    })
    const structured = modules.actions.version >= SCALED_COMBAT_ACTION_VERSION
    const equippedItemKeyBySlot = deriveTextOpenWorldEquippedItemKeysV1(modules, input.state.inventory)
    const playerStats = deriveTextOpenWorldPlayerStatsFromModulesV1({
      modules,
      level: input.state.player.level,
      attributes: input.state.player.attributes,
      equippedItemKeyBySlot,
    })
    const actorEnemy = input.authorization.actorCombatantKey === 'player'
      ? null
      : input.state.combat && 'version' in input.state.combat
        ? input.state.combat.enemies.find(enemy => enemy.combatantKey === input.authorization.actorCombatantKey) ?? fail(new SfProjectCopyText("/source_065f45998b9c6f1632eff8eb",'伤害行动者敌人不存在'))
        : fail(new SfProjectCopyText("/source_4a5e85b13d4799591c8f5cfc",'伤害结算缺少新版战斗投影'))
    const actorDefinition = actorEnemy ? modules.combat.enemies.find(enemy => enemy.key === actorEnemy.enemyKey) ?? fail(new SfProjectCopyText("/source_1f901a034308b9c403fc39ad",'伤害行动者定义不存在')) : null
    const actorStructuredModifiers = structured
      ? statusModifiers(modules, input.state, input.authorization.actorCombatantKey)
      : null
    const actorPassiveModifiers = structured && input.authorization.actorCombatantKey === 'player'
      ? passiveModifiers(modules, input.state)
      : null
    const scaledPlayerSkill = structured
      && input.authorization.actorCombatantKey === 'player'
      && input.authorization.actionKind === 'skill'
    const scalingAttribute = scaledPlayerSkill
      ? skill.scalingAttribute ?? fail(((sfDetailP014)=>new SfProjectCopyText("/source_8813b673447ed2d82f8ebe70",`Action v17攻击技能缺少scalingAttribute:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(skill.key)))
      : null
    const baseAttack = actorDefinition?.attack ?? (scalingAttribute == null
      ? playerStats.attack
      : input.state.player.attributes[scalingAttribute])
    const attackModifier = structured && !scaledPlayerSkill
      ? (actorStructuredModifiers?.attack ?? 0) + (actorPassiveModifiers?.attack ?? 0)
      : 0
    const attack = Math.max(0, Math.floor(baseAttack + attackModifier))
    const skillPower = structured && input.authorization.actionKind !== 'basic-attack'
      ? structuredSkillPower({ modules, state: input.state, actorCombatantKey: input.authorization.actorCombatantKey })
      : 0
    const criticalChance = actorDefinition?.criticalChance ?? playerStats.criticalChance
    const criticalChanceBasisPoints = Math.min(
      modules.combat.resolution.criticalChanceCapBasisPoints,
      Math.max(0, Math.round(criticalChance * modules.combat.resolution.criticalRollMaximum)
        + (actorStructuredModifiers?.criticalChanceBasisPoints ?? 0)
        + (actorPassiveModifiers?.criticalChanceBasisPoints ?? 0)),
    )
    return input.authorization.targetCombatantKeys.map((targetCombatantKey, index) => {
      const targetEnemy = targetCombatantKey === 'player'
        ? null
        : input.state.combat && 'version' in input.state.combat
          ? input.state.combat.enemies.find(enemy => enemy.combatantKey === targetCombatantKey) ?? fail(((sfDetailP015)=>new SfProjectCopyText("/source_c19be1def1129c4d7518bb00",`伤害目标不存在:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(targetCombatantKey)))
          : fail(new SfProjectCopyText("/source_4a5e85b13d4799591c8f5cfc",'伤害结算缺少新版战斗投影'))
      const targetDefinition = targetEnemy ? modules.combat.enemies.find(enemy => enemy.key === targetEnemy.enemyKey) ?? fail(new SfProjectCopyText("/source_b70bbd82b333282f55c8c43d",'伤害目标定义不存在')) : null
      const targetStructuredModifiers = structured
        ? statusModifiers(modules, input.state, targetCombatantKey)
        : null
      const targetPassiveModifiers = structured && targetCombatantKey === 'player'
        ? passiveModifiers(modules, input.state)
        : null
      const defense = Math.max(0, Math.floor(
        (targetDefinition?.defense ?? playerStats.defense)
        + (targetStructuredModifiers?.defense ?? 0)
        + (targetPassiveModifiers?.defense ?? 0),
      ))
      const beforeHealth = Math.floor(targetEnemy?.currentHealth ?? input.state.player.health)
      if (beforeHealth <= 0) fail(((sfDetailP016)=>new SfProjectCopyText("/source_637774e03a6e765ea23307dd",`不能伤害已经战败的目标:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(targetCombatantKey)))
      const damageBeforeDefense = Math.min(
        modules.combat.resolution.maximumDamage,
        Math.max(0, Math.floor(
          attack * skillResolution.powerNumerator / skillResolution.powerDenominator
          + skillResolution.flatDamage
          + skillPower,
        )),
      )
      const damageAfterDefense = Math.min(
        modules.combat.resolution.maximumDamage,
        Math.max(modules.combat.resolution.minimumDamage, damageBeforeDefense - defense),
      )
      const criticalDrawValue = parsedEvidence[index].value
      const critical = criticalChanceBasisPoints > 0 && criticalDrawValue <= criticalChanceBasisPoints
      const computedDamage = Math.min(
        modules.combat.resolution.maximumDamage,
        critical
          ? Math.floor(damageAfterDefense * modules.combat.resolution.criticalMultiplierNumerator / modules.combat.resolution.criticalMultiplierDenominator)
          : damageAfterDefense,
      )
      const appliedDamage = Math.min(beforeHealth, computedDamage)
      const afterHealth = beforeHealth - appliedDamage
      return {
        targetCombatantKey, attack, defense,
        powerNumerator: skillResolution.powerNumerator,
        powerDenominator: skillResolution.powerDenominator,
        flatDamage: skillResolution.flatDamage,
        damageBeforeDefense, damageAfterDefense,
        criticalChanceBasisPoints, criticalDrawValue, critical,
        computedDamage, appliedDamage, beforeHealth, afterHealth,
        defeated: afterHealth === 0,
        ...(structured ? { skillPower } : {}),
      }
    })
  }

  const structuredResolutionsFor = (input: {
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldCombatActionAuthorizationV1
    targetResolutions: Array<TextOpenWorldCombatTargetResolutionV1 | TextOpenWorldCombatTargetResolutionV2>
  }): {
    mechanicKind: TextOpenWorldCombatActionAuthorizationV1['mechanicKind']
    recoveryResolutions: TextOpenWorldCombatRecoveryResolutionV2[]
    resourceResolutions: TextOpenWorldCombatResourceResolutionV2[]
    statusResolutions: TextOpenWorldCombatStatusResolutionV2[]
    expiredStatusKeys: string[]
    afterStatusInstancesByCombatantKey: TextOpenWorldCombatRuntimeStateV2['statusInstancesByCombatantKey']
  } => {
    const progression = progressionV2(modules)
    const originalCombat = combatV2(input.state)
    let combat = structuredClone(originalCombat)
    const skill = input.authorization.skillKey == null
      ? null
      : progression.skills.find(candidate => candidate.key === input.authorization.skillKey)
        ?? fail(((sfDetailP017)=>new SfProjectCopyText("/source_af3f252a38663e24f0e26b98",`Progression v2技能不存在:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(input.authorization.skillKey)))
    const mechanicKind = skill?.mechanic.kind === 'passive-static'
      ? fail(new SfProjectCopyText("/source_d00b8a40e599cac9a5f933aa",'战斗不能主动执行passive-static技能'))
      : skill?.mechanic.kind ?? null
    if (input.authorization.actionKind === 'basic-attack' && mechanicKind !== 'attack') fail(new SfProjectCopyText("/source_51688f2fdbb92552e11b30e3",'普通攻击必须使用attack机制'))
    if (input.authorization.actorKey === 'system' && mechanicKind === 'resource') fail(new SfProjectCopyText("/source_0c2ddb9d8518dcf620e0b1e5",'resource技能仅允许玩家使用'))
    if (mechanicKind !== 'attack' && input.targetResolutions.length) fail(new SfProjectCopyText("/source_45cf2a511e950cca9bfd40a9",'非攻击机制不能包含伤害结算'))

    const actorCombatantKey = input.authorization.actorCombatantKey
    const actorEnemy = actorCombatantKey === 'player'
      ? null
      : combat.enemies.find(enemy => enemy.combatantKey === actorCombatantKey) ?? fail(new SfProjectCopyText("/source_5de57b3fd43a6beaadfbe460",'技能行动者不存在'))
    const scalingValueFor = (attribute: 'power' | 'vitality' | 'agility') => {
      if (actorCombatantKey === 'player') return integer(input.state.player.attributes[attribute], ((sfDetailP018)=>new SfProjectCopyText("/source_27c07352b6a7b677b4c2a713",`玩家${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(attribute)))
      const definition = modules.combat.enemies.find(enemy => enemy.key === actorEnemy!.enemyKey) ?? fail(new SfProjectCopyText("/source_4c4ebb1ea4d99814fadd51d7",'敌人定义不存在'))
      return integer(attribute === 'power' ? definition.attack : attribute === 'vitality' ? definition.defense : definition.initiative, ((sfDetailP019)=>new SfProjectCopyText("/source_7ad1b938f4a381c5b1ba3439",`敌人${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(attribute)))
    }
    const skillPower = mechanicKind === 'recovery' || mechanicKind === 'resource'
      ? structuredSkillPower({ modules, state: input.state, actorCombatantKey })
      : 0
    const mechanicAmount = (mechanic: Extract<TextOpenWorldProgressionModuleV2['skills'][number]['mechanic'], { kind: 'recovery' | 'resource' }>, scalingValue: number) => {
      const scaled = Math.floor(scalingValue * mechanic.scalingNumerator / mechanic.scalingDenominator)
      const requested = mechanic.baseAmount + scaled + skillPower
      return integer(Math.max(0, requested), ((sfDetailP020)=>new SfProjectCopyText("/source_6ca8c1700e00d8dd1135f17b",`${sfDetailP020}恢复量`,{p0:sfDetailP020}))(sfCopyParameter(mechanic.kind)))
    }

    const recoveryResolutions: TextOpenWorldCombatRecoveryResolutionV2[] = []
    const resourceResolutions: TextOpenWorldCombatResourceResolutionV2[] = []
    const statusResolutions: TextOpenWorldCombatStatusResolutionV2[] = []
    if (skill?.mechanic.kind === 'recovery') {
      if (input.authorization.targetCombatantKeys.length !== 1 || input.authorization.targetCombatantKeys[0] !== actorCombatantKey) {
        fail(new SfProjectCopyText("/source_3b5dd0d4759a85d01489a452",'recovery技能只能恢复行动者'))
      }
      const scalingAttribute = skill.scalingAttribute ?? fail(new SfProjectCopyText("/source_e9cd6eaf00fbea043d6e9027",'recovery技能缺少scalingAttribute'))
      const scalingValue = scalingValueFor(scalingAttribute)
      const requestedRecovery = mechanicAmount(skill.mechanic, scalingValue)
      const targetEnemy = actorCombatantKey === 'player' ? null : actorEnemy
      const maximumHealth = targetEnemy?.maximumHealth ?? input.state.player.maximumHealth
      const beforeHealth = targetEnemy?.currentHealth ?? input.state.player.health
      const afterHealth = Math.min(maximumHealth, beforeHealth + requestedRecovery)
      recoveryResolutions.push({
        targetCombatantKey: actorCombatantKey,
        scalingAttribute,
        scalingValue,
        baseAmount: skill.mechanic.baseAmount,
        scalingNumerator: skill.mechanic.scalingNumerator,
        scalingDenominator: skill.mechanic.scalingDenominator,
        skillPower,
        requestedRecovery,
        appliedRecovery: afterHealth - beforeHealth,
        maximumHealth,
        beforeHealth,
        afterHealth,
      })
    } else if (skill?.mechanic.kind === 'resource') {
      if (actorCombatantKey !== 'player' || input.authorization.targetCombatantKeys.length !== 1
        || input.authorization.targetCombatantKeys[0] !== 'player') fail(new SfProjectCopyText("/source_5a2c0cf8c076bc8f1cce2918",'resource技能仅允许恢复玩家自身'))
      const scalingAttribute = skill.scalingAttribute ?? fail(new SfProjectCopyText("/source_53049592121a103e7ae9782c",'resource技能缺少scalingAttribute'))
      const scalingValue = scalingValueFor(scalingAttribute)
      const requestedRecovery = mechanicAmount(skill.mechanic, scalingValue)
      const beforeSkillResource = input.authorization.afterSkillResource
      const afterSkillResource = Math.min(input.state.player.maximumSkillResource, beforeSkillResource + requestedRecovery)
      resourceResolutions.push({
        targetCombatantKey: 'player',
        scalingAttribute,
        scalingValue,
        baseAmount: skill.mechanic.baseAmount,
        scalingNumerator: skill.mechanic.scalingNumerator,
        scalingDenominator: skill.mechanic.scalingDenominator,
        skillPower,
        requestedRecovery,
        appliedRecovery: afterSkillResource - beforeSkillResource,
        maximumSkillResource: input.state.player.maximumSkillResource,
        beforeSkillResource,
        afterSkillResource,
      })
    } else if (skill?.mechanic.kind === 'status') {
      const statusKey = skill.mechanic.statusKey
      for (const targetCombatantKey of input.authorization.targetCombatantKeys) {
        const beforeStatus = combat.statusInstancesByCombatantKey[targetCombatantKey]
          ?.find(instance => instance.statusKey === statusKey) ?? null
        const applied = applyTextOpenWorldCombatStatusV2({
          combat,
          progression,
          targetCombatantKey,
          sourceCombatantKey: actorCombatantKey,
          sourceSkillKey: skill.key,
        })
        combat = applied.combat
        const afterStatus = combat.statusInstancesByCombatantKey[targetCombatantKey]
          ?.find(instance => instance.statusKey === statusKey) ?? null
        statusResolutions.push({
          targetCombatantKey,
          statusKey,
          outcome: applied.outcome,
          beforeStatus: beforeStatus == null ? null : structuredClone(beforeStatus),
          afterStatus: afterStatus == null ? null : structuredClone(afterStatus),
        })
      }
    }
    const settled = settleTextOpenWorldCombatStatusesAfterTurnV2({
      combat,
      progression,
      combatantKey: actorCombatantKey,
    })
    return {
      mechanicKind,
      recoveryResolutions,
      resourceResolutions,
      statusResolutions,
      expiredStatusKeys: settled.expiredStatusKeys,
      afterStatusInstancesByCombatantKey: structuredClone(settled.combat.statusInstancesByCombatantKey),
    }
  }

  const prepare = (input: CombatActionInput): TextOpenWorldCombatActionAuthorizationV1 => {
    const authorization = prepareBase(input)
    if (modules.actions.version < 11) {
      if (input.evidence?.length) fail(new SfProjectCopyText("/source_bc715abbcdbc99a66249b325",'Action v10战斗不能包含随机证据'))
      return authorization
    }
    const randomRequests = randomRequestsForBase(authorization)
    const evidence = input.evidence ?? fail(new SfProjectCopyText("/source_07c03d1a171ff10e4d117912",'Action v11战斗行动缺少随机证据'))
    const targetResolutions = targetResolutionsFor({ state: input.state, authorization, evidence })
    if (modules.actions.version >= SCALED_COMBAT_ACTION_VERSION) {
      const legacyStatusEffects = authorization.effectKeys.filter(effectKey => {
        const effect = modules.actions.effects.find(item => item.key === effectKey)!
        return effect.operation === 'apply-status' || effect.operation === 'remove-status'
      })
      if (legacyStatusEffects.length) fail(new SfProjectCopyText("/source_9cefef163c068f3acfcda30b",'Action v17战斗技能不能复用旧apply-status/remove-status Effect'))
      const structured = structuredResolutionsFor({ state: input.state, authorization, targetResolutions })
      return {
        ...authorization,
        resolutionVersion: 2,
        randomRequests,
        targetResolutions,
        ...structured,
      }
    }
    const statusEffectKeys = authorization.effectKeys.filter(effectKey => {
      const effect = modules.actions.effects.find(item => item.key === effectKey)!
      return effect.operation === 'apply-status' || effect.operation === 'remove-status'
    })
    return {
      ...authorization,
      resolutionVersion: 1 as const,
      randomRequests,
      targetResolutions,
      statusEffectKeys,
    }
  }

  const assertAuthorization = (input: {
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldCombatActionAuthorizationV1
    conditionResults?: Record<string, boolean>
    evidence?: TextOpenWorldRandomEvidenceV1[]
  }) => {
    let evidence = input.evidence
    if (modules.actions.version >= 11 && !evidence) {
      if (![1, 2].includes(Number(input.authorization.resolutionVersion))
        || !input.authorization.randomRequests || !input.authorization.targetResolutions) fail(new SfProjectCopyText("/source_9e542d961afbd4153b62fc62",'Action v11+战斗授权缺少结算字段'))
      evidence = input.authorization.randomRequests.map((request, index) => ({
        ...request,
        algorithm: 'sha256-range-v1' as const,
        seedHash: '0'.repeat(64),
        inputHash: '0'.repeat(64),
        drawIndex: index,
        value: input.authorization.targetResolutions?.[index]?.criticalDrawValue ?? fail(((sfDetailP021)=>new SfProjectCopyText("/source_69b136c7d7458cc61f6c002f",`战斗授权缺少随机结果:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(index))),
      }))
    }
    const authorizationSkill = input.authorization.skillKey == null
      ? null
      : modules.progression.skills.find(skill => skill.key === input.authorization.skillKey)
        ?? fail(((sfDetailP022)=>new SfProjectCopyText("/source_f9061a253f940a1dfae4687a",`战斗授权技能不存在:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(input.authorization.skillKey)))
    const expected = prepare({
      state: input.state,
      actionKey: input.authorization.actionKey,
      targetKey: input.authorization.actionKind === 'item'
        ? input.authorization.itemKey
        : input.authorization.actionKind !== 'enemy-skill' && authorizationSkill?.target === 'single-enemy'
          ? input.authorization.targetCombatantKeys[0]
          : null,
      actorKey: input.authorization.actorKey,
      conditionResults: input.conditionResults ?? Object.fromEntries(modules.actions.conditions.map(condition => [condition.key, true])),
      evidence,
    })
    if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(input.authorization)) fail(new SfProjectCopyText("/source_d199d7c60b18e2ad397d6cb7",'战斗行动授权与当前状态不一致'))
  }

  const applyAuthorization = (input: {
    beforeState: TextOpenWorldEffectStateV1
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldCombatActionAuthorizationV1
  }): TextOpenWorldCombatRuntimeStateV1 | TextOpenWorldCombatRuntimeStateV2 => {
    assertAuthorization({ state: input.beforeState, authorization: input.authorization })
    const clonedCombat = structuredClone(input.state.combat)
    if (!isTextOpenWorldCombatRuntimeStateV1(clonedCombat) && !isTextOpenWorldCombatRuntimeStateV2(clonedCombat)) fail(new SfProjectCopyText("/source_13843a946b84e568fbd5b687",'战斗行动缺少新版战斗投影'))
    let combat: TextOpenWorldCombatRuntimeStateV1 | TextOpenWorldCombatRuntimeStateV2 = clonedCombat
    if ((input.authorization.resolutionVersion === 2) !== isTextOpenWorldCombatRuntimeStateV2(combat)) {
      fail(new SfProjectCopyText("/source_be82f49c104c066b402368e7",'结构化战斗授权与RuntimeState版本不一致'))
    }
    if (combat.instanceKey !== input.authorization.instanceKey || combat.phase !== input.authorization.beforePhase
      || combat.round !== input.authorization.beforeRound || combat.turnIndex !== input.authorization.beforeTurnIndex
      || combat.activeCombatantKey !== input.authorization.beforeActiveCombatantKey) fail(new SfProjectCopyText("/source_cd20b2af58241fd6b8c8edb6",'战斗行动应用基线已变化'))
    if (input.state.player.skillResource !== input.authorization.afterSkillResource) fail(new SfProjectCopyText("/source_dd4c95e069aa2d1dbfc957a1",'战斗行动资源消耗与授权不一致'))
    for (const resolution of input.authorization.targetResolutions ?? []) {
      if (resolution.targetCombatantKey === 'player') {
        if (input.state.player.health !== resolution.beforeHealth) fail(new SfProjectCopyText("/source_e662922db9ee2b69d93e3b25",'玩家伤害应用基线已变化'))
        input.state.player.health = resolution.afterHealth
      } else {
        const enemy = combat.enemies.find(item => item.combatantKey === resolution.targetCombatantKey) ?? fail(new SfProjectCopyText("/source_5210d810974f162f7ba7a450",'敌人伤害目标不存在'))
        if (enemy.currentHealth !== resolution.beforeHealth) fail(new SfProjectCopyText("/source_49afecea3858c5760d0e7cad",'敌人伤害应用基线已变化'))
        enemy.currentHealth = resolution.afterHealth
        enemy.defeated = resolution.defeated
      }
    }
    for (const resolution of input.authorization.recoveryResolutions ?? []) {
      if (resolution.targetCombatantKey === 'player') {
        if (input.state.player.health !== resolution.beforeHealth
          || input.state.player.maximumHealth !== resolution.maximumHealth) fail(new SfProjectCopyText("/source_2ef4a076918759c5f4239936",'玩家治疗应用基线已变化'))
        input.state.player.health = resolution.afterHealth
      } else {
        const enemy = combat.enemies.find(item => item.combatantKey === resolution.targetCombatantKey) ?? fail(new SfProjectCopyText("/source_7b28e754da665cc300dba625",'敌人治疗目标不存在'))
        if (enemy.currentHealth !== resolution.beforeHealth || enemy.maximumHealth !== resolution.maximumHealth) fail(new SfProjectCopyText("/source_f1652a76f83d60995ed4c7c8",'敌人治疗应用基线已变化'))
        enemy.currentHealth = resolution.afterHealth
        enemy.defeated = resolution.afterHealth === 0
      }
    }
    for (const resolution of input.authorization.resourceResolutions ?? []) {
      if (resolution.targetCombatantKey !== 'player'
        || input.authorization.actorCombatantKey !== 'player'
        || input.state.player.skillResource !== resolution.beforeSkillResource
        || input.state.player.maximumSkillResource !== resolution.maximumSkillResource) fail(new SfProjectCopyText("/source_e333ef3ec35fd2cb271efb83",'资源恢复应用基线已变化'))
      input.state.player.skillResource = resolution.afterSkillResource
    }
    if (isTextOpenWorldCombatRuntimeStateV2(combat)) {
      const progression = progressionV2(modules)
      const actualStatusResolutions: TextOpenWorldCombatStatusResolutionV2[] = []
      const skill = input.authorization.skillKey == null
        ? null
        : progression.skills.find(candidate => candidate.key === input.authorization.skillKey) ?? fail(new SfProjectCopyText("/source_9dd574774a728fb43de16602",'结构化战斗技能不存在'))
      if (skill?.mechanic.kind === 'status') {
        const statusKey = skill.mechanic.statusKey
        for (const targetCombatantKey of input.authorization.targetCombatantKeys) {
          const beforeStatus = combat.statusInstancesByCombatantKey[targetCombatantKey]
            ?.find(instance => instance.statusKey === statusKey) ?? null
          const applied = applyTextOpenWorldCombatStatusV2({
            combat,
            progression,
            targetCombatantKey,
            sourceCombatantKey: input.authorization.actorCombatantKey,
            sourceSkillKey: skill.key,
          })
          combat = applied.combat
          const afterStatus = combat.statusInstancesByCombatantKey[targetCombatantKey]
            ?.find(instance => instance.statusKey === statusKey) ?? null
          actualStatusResolutions.push({
            targetCombatantKey,
            statusKey,
            outcome: applied.outcome,
            beforeStatus: beforeStatus == null ? null : structuredClone(beforeStatus),
            afterStatus: afterStatus == null ? null : structuredClone(afterStatus),
          })
        }
      }
      if (canonicalProductProductionJsonV2(actualStatusResolutions)
        !== canonicalProductProductionJsonV2(input.authorization.statusResolutions ?? [])) {
        fail(new SfProjectCopyText("/source_1eb83294f5322f7195a783a2",'状态技能结算与授权不一致'))
      }
      const settled = settleTextOpenWorldCombatStatusesAfterTurnV2({
        combat,
        progression,
        combatantKey: input.authorization.actorCombatantKey,
      })
      combat = settled.combat
      if (canonicalProductProductionJsonV2(settled.expiredStatusKeys)
        !== canonicalProductProductionJsonV2(input.authorization.expiredStatusKeys ?? [])
        || canonicalProductProductionJsonV2(combat.statusInstancesByCombatantKey)
          !== canonicalProductProductionJsonV2(input.authorization.afterStatusInstancesByCombatantKey)) {
        fail(new SfProjectCopyText("/source_56262bb52ccfc320b3c212e8",'战斗行动结束状态快照与授权不一致'))
      }
    }
    if (input.authorization.skillKey && input.authorization.cooldownTurns > 0) {
      const cooldowns = input.authorization.actorCombatantKey === 'player'
        ? combat.cooldownUntilRoundBySkillKey!
        : combat.enemies.find(enemy => enemy.combatantKey === input.authorization.actorCombatantKey)?.cooldownUntilRoundBySkillKey ?? fail(new SfProjectCopyText("/source_7fde0c8ded7a2d3fe539b3a8",'敌人冷却投影不存在'))
      cooldowns[input.authorization.skillKey] = input.authorization.cooldownUntilRound
    }
    combat.phase = 'action-resolved'
    combat.lastAction = {
      actionKey: input.authorization.actionKey,
      actorCombatantKey: input.authorization.actorCombatantKey,
      kind: input.authorization.actionKind,
      skillKey: input.authorization.skillKey,
      itemKey: input.authorization.itemKey,
      targetCombatantKeys: [...input.authorization.targetCombatantKeys],
      round: input.authorization.beforeRound,
      turnIndex: input.authorization.beforeTurnIndex,
      ...(input.authorization.resolutionVersion === 1
        ? { targetResolutions: structuredClone(input.authorization.targetResolutions ?? []) }
        : input.authorization.resolutionVersion === 2
          ? {
              targetResolutions: structuredClone(input.authorization.targetResolutions ?? []),
              mechanicKind: input.authorization.mechanicKind ?? null,
              recoveryResolutions: structuredClone(input.authorization.recoveryResolutions ?? []),
              resourceResolutions: structuredClone(input.authorization.resourceResolutions ?? []),
              statusResolutions: structuredClone(input.authorization.statusResolutions ?? []),
              expiredStatusKeys: [...(input.authorization.expiredStatusKeys ?? [])],
            }
          : {}),
    }
    const verificationState = structuredClone(input.state)
    verificationState.combat = combat
    validateTextOpenWorldCombatRuntimeStateV1({ modules, state: verificationState })
    return combat
  }

  const nextEnemyAction = (state: TextOpenWorldEffectStateV1): { actionKey: string; targetKey: null } | null => {
    const combat = combatV10({ modules, state })
    if (combat.activeCombatantKey === 'player') return null
    const enemy = combat.enemies.find(item => item.combatantKey === combat.activeCombatantKey) ?? fail(new SfProjectCopyText("/source_a59d2f81b8c29c0cf16bef43",'当前敌人行动者不存在'))
    const definition = modules.combat.enemies.find(item => item.key === enemy.enemyKey)!
    const strategy = modules.combat.strategyProfiles.find(item => item.key === definition.strategyProfileKey)!
    const skillKey = strategy.prioritySkillKeys.find(candidate => (enemy.cooldownUntilRoundBySkillKey?.[candidate] ?? 0) <= combat.round)
      ?? strategy.fallbackSkillKey
    const owners = modules.actions.actions.filter(action => action.category === 'combat-enemy-skill'
      && performEffect(modules, action.key).payload.skillKey === skillKey)
    if (owners.length !== 1) fail(((sfDetailP023)=>new SfProjectCopyText("/source_9782b1683aa00580f80a1cd7",`敌人技能必须对应唯一系统战斗Action:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(skillKey)))
    return { actionKey: owners[0].key, targetKey: null }
  }

  return { prepare, randomRequestsFor, assertAuthorization, applyAuthorization, nextEnemyAction, remainingCooldowns: (state: TextOpenWorldEffectStateV1) => {
    const combat = combatV10({ modules, state })
    return remainingCooldowns(modules, combat, 'player')
  } }
}
