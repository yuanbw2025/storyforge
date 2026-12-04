import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  TextOpenWorldCombatRuntimeStateV1,
  TextOpenWorldCombatRuntimeStateV2,
  TextOpenWorldCombatTransitionAuthorizationV1,
  TextOpenWorldCombatTransitionIntentV1,
  TextOpenWorldEffectStateV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { deriveTextOpenWorldEquippedItemKeysV1 } from './inventory'
import { parseTextOpenWorldModulesV1 } from './modules'
import { deriveTextOpenWorldPlayerStatsFromModulesV1 } from './player-stats'
import { createTextOpenWorldCombatDefinitionCatalogV1 } from './combat-definitions'
import {
  beginTextOpenWorldCombatantTurnV2,
  clearTextOpenWorldCombatStatusesAtTerminalV2,
  isTextOpenWorldCombatRuntimeStateV2,
  settleTextOpenWorldCombatStatusesAfterTurnV2,
  validateTextOpenWorldCombatStatusStateV2,
} from './combat-status'

type TextOpenWorldModernCombatRuntimeState = TextOpenWorldCombatRuntimeStateV1 | TextOpenWorldCombatRuntimeStateV2

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_9e7a527b118da6d8eecee049", `[text-open-world-combat-state] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isSafeInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP0)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP0}无效`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return Number(value)
}

export function isTextOpenWorldCombatRuntimeStateV1(value: unknown): value is TextOpenWorldCombatRuntimeStateV1 {
  return Boolean(value && typeof value === 'object' && (value as { version?: unknown }).version === 1)
}

function expectedEnemies(
  modules: TextOpenWorldParsedModulesV1,
  encounterKey: string,
): TextOpenWorldCombatRuntimeStateV1['enemies'] {
  const encounter = modules.combat.encounters.find(item => item.key === encounterKey) ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_ff7dbec152fcbf8fc753ca5a",`遭遇不存在:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(encounterKey)))
  return encounter.enemyGroups.flatMap(group => {
    const definition = modules.combat.enemies.find(enemy => enemy.key === group.enemyKey) ?? fail(((sfDetailP03)=>new SfProjectCopyText("/source_6e290c91c5b4c502464e107e",`敌人不存在:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(group.enemyKey)))
    return Array.from({ length: group.count }, (_, index) => ({
      combatantKey: `enemy.${group.order}.${index + 1}`,
      groupKey: group.key,
      enemyKey: definition.key,
      currentHealth: definition.maximumHealth,
      maximumHealth: definition.maximumHealth,
      initiative: definition.initiative,
      defeated: false,
      ...(modules.actions.version >= 10 ? { cooldownUntilRoundBySkillKey: {} } : {}),
    }))
  })
}

function orderFor(combat: Pick<TextOpenWorldModernCombatRuntimeState, 'playerInitiative' | 'enemies'>): string[] {
  return [
    { combatantKey: 'player', initiative: combat.playerInitiative, sideOrder: 0 },
    ...combat.enemies.map(enemy => ({ combatantKey: enemy.combatantKey, initiative: enemy.initiative, sideOrder: 1 })),
  ].sort((left, right) => right.initiative - left.initiative
    || left.sideOrder - right.sideOrder
    || left.combatantKey.localeCompare(right.combatantKey))
    .map(item => item.combatantKey)
}

function alive(combat: TextOpenWorldModernCombatRuntimeState, playerHealth: number, combatantKey: string): boolean {
  return combatantKey === 'player'
    ? playerHealth > 0
    : combat.enemies.find(enemy => enemy.combatantKey === combatantKey)?.defeated === false
}

export function validateTextOpenWorldCombatRuntimeStateV1(input: {
  modules: TextOpenWorldParsedModulesV1
  state: TextOpenWorldEffectStateV1
}): TextOpenWorldModernCombatRuntimeState | null {
  const combat = input.state.combat
  if (combat == null) return null
  const runtimeV1 = isTextOpenWorldCombatRuntimeStateV1(combat)
  const runtimeV2 = isTextOpenWorldCombatRuntimeStateV2(combat)
  if (!runtimeV1 && !runtimeV2) {
    if (input.modules.combat.sourceVersion !== 1) fail(new SfProjectCopyText("/source_cff3ecde0fceab66816a8849",'Combat v2 Session不能使用旧战斗投影'))
    if (!input.modules.combat.encounters.some(item => item.key === combat.encounterKey)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_22623be00ec4947f2a5d31aa",`旧战斗遭遇不存在:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(combat.encounterKey)))
    if (!['active', 'victory', 'defeat', 'escaped'].includes(combat.status)) fail(new SfProjectCopyText("/source_e6f58f3de1d15948883c2b8c",'旧战斗状态无效'))
    return null
  }
  if (runtimeV2 !== (input.modules.combat.sourceVersion === 4)) {
    fail(new SfProjectCopyText("/source_04b0921865c169c422fd9aab",'Combat v4必须且只能使用CombatRuntimeState v2'))
  }
  if (typeof combat.instanceKey !== 'string' || !combat.instanceKey || combat.instanceKey.length > 200) fail(new SfProjectCopyText("/source_0f685c368bd73c4a213b2b1a",'combat.instanceKey无效'))
  const encounter = input.modules.combat.encounters.find(item => item.key === combat.encounterKey) ?? fail(((sfDetailP05)=>new SfProjectCopyText("/source_445ca3937c1f7de8edbf51f0",`战斗遭遇不存在:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(combat.encounterKey)))
  const playerInitiative = integer(combat.playerInitiative, 'combat.playerInitiative', 0, 1_000_000)
  const expected = expectedEnemies(input.modules, encounter.key)
  if (!Array.isArray(combat.enemies) || combat.enemies.length !== expected.length) fail(new SfProjectCopyText("/source_3f44146fe8b51d9b42cc8829",'战斗敌人实例与遭遇定义不一致'))
  const expectedByKey = new Map(expected.map(enemy => [enemy.combatantKey, enemy]))
  const seen = new Set<string>()
  combat.enemies.forEach((enemy, index) => {
    if (!enemy || typeof enemy !== 'object' || typeof enemy.combatantKey !== 'string' || seen.has(enemy.combatantKey)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_02fbb97b39f80777dcb7535a",`combat.enemies[${sfDetailP06}].combatantKey无效`,{p0:sfDetailP06}))(sfCopyParameter(index)))
    seen.add(enemy.combatantKey)
    const definition = expectedByKey.get(enemy.combatantKey) ?? fail(((sfDetailP07)=>new SfProjectCopyText("/source_3e3b1100c2505c0ebaebaaf3",`战斗敌人实例不属于遭遇:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(enemy.combatantKey)))
    if (enemy.groupKey !== definition.groupKey || enemy.enemyKey !== definition.enemyKey
      || enemy.maximumHealth !== definition.maximumHealth || enemy.initiative !== definition.initiative) fail(((sfDetailP08)=>new SfProjectCopyText("/source_4e837c226a3b1d4cff5c4cd6",`战斗敌人实例定义漂移:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(enemy.combatantKey)))
    const currentHealth = integer(enemy.currentHealth, `combat.enemies[${index}].currentHealth`, 0, enemy.maximumHealth)
    if (enemy.defeated !== (currentHealth === 0)) fail(((sfDetailP09)=>new SfProjectCopyText("/source_14ee18396e1233d945342e32",`战斗敌人生命与战败标记不一致:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(enemy.combatantKey)))
    if (input.modules.actions.version >= 10) {
      if (!enemy.cooldownUntilRoundBySkillKey || typeof enemy.cooldownUntilRoundBySkillKey !== 'object' || Array.isArray(enemy.cooldownUntilRoundBySkillKey)) fail(((sfDetailP010)=>new SfProjectCopyText("/source_bb902b6ad3dea26fdb88a9b7",`敌人技能冷却投影缺失:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(enemy.combatantKey)))
      for (const [skillKey, readyRound] of Object.entries(enemy.cooldownUntilRoundBySkillKey)) {
        if (!input.modules.progression.skills.some(skill => skill.key === skillKey)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_cc9e42dd8dfbed1e71ebf123",`敌人冷却引用未知技能:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(skillKey)))
        integer(readyRound, ((sfDetailP012,sfDetailP1)=>new SfProjectCopyText("/source_4f1d7c4538f33b6c2520a037",`enemy cooldown ${sfDetailP012}.${sfDetailP1}`,{p0:sfDetailP012,p1:sfDetailP1}))(sfCopyParameter(enemy.combatantKey),sfCopyParameter(skillKey)), 1, 100_000)
      }
    } else if (enemy.cooldownUntilRoundBySkillKey != null) fail(((sfDetailP013)=>new SfProjectCopyText("/source_7d50d563b521e4ef728e93ba",`旧战斗投影不能包含敌人技能冷却:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(enemy.combatantKey)))
  })
  if (input.modules.actions.version >= 10) {
    if (!combat.cooldownUntilRoundBySkillKey || typeof combat.cooldownUntilRoundBySkillKey !== 'object' || Array.isArray(combat.cooldownUntilRoundBySkillKey)) fail(new SfProjectCopyText("/source_1d44bffea9dc0d2dc51ab078",'玩家技能冷却投影缺失'))
    for (const [skillKey, readyRound] of Object.entries(combat.cooldownUntilRoundBySkillKey)) {
      if (!input.modules.progression.skills.some(skill => skill.key === skillKey)) fail(((sfDetailP014)=>new SfProjectCopyText("/source_82a2baeee03b43e393841704",`玩家冷却引用未知技能:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(skillKey)))
      integer(readyRound, ((sfDetailP015)=>new SfProjectCopyText("/source_e898b0db980ce62a03c00324",`player cooldown ${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(skillKey)), 1, 100_000)
    }
    if (combat.lastAction === undefined) fail(new SfProjectCopyText("/source_8675a4531adc83b866dde011",'战斗lastAction投影缺失'))
    if (combat.lastAction != null) {
      const action = combat.lastAction
      if (!input.modules.actions.actions.some(item => item.key === action.actionKey)) fail(new SfProjectCopyText("/source_37589f0e4cf83b50b33b70f4",'lastAction引用未知Action'))
      if (!['player', ...combat.enemies.map(enemy => enemy.combatantKey)].includes(action.actorCombatantKey)) fail(new SfProjectCopyText("/source_f99a6195282196ef87df375a",'lastAction行动者不存在'))
      if (!['basic-attack', 'skill', 'item', 'escape', 'enemy-skill'].includes(action.kind)) fail(new SfProjectCopyText("/source_8925e17d94ea6ca70aecaf90",'lastAction.kind无效'))
      if (action.skillKey != null && !input.modules.progression.skills.some(skill => skill.key === action.skillKey)) fail(new SfProjectCopyText("/source_e62d46ab0562b4bab41374ec",'lastAction技能不存在'))
      if (action.itemKey != null && !input.modules.items.items.some(item => item.key === action.itemKey)) fail(new SfProjectCopyText("/source_38e5f83da235c7a3017ef916",'lastAction道具不存在'))
      if (!Array.isArray(action.targetCombatantKeys) || new Set(action.targetCombatantKeys).size !== action.targetCombatantKeys.length
        || action.targetCombatantKeys.some(key => !['player', ...combat.enemies.map(enemy => enemy.combatantKey)].includes(key))) fail(new SfProjectCopyText("/source_74e1adb7967b1c2fd3b8314b",'lastAction目标无效'))
      integer(action.round, 'lastAction.round', 1, combat.round)
      integer(action.turnIndex, 'lastAction.turnIndex', 0, combat.turnOrder.length - 1)
      if (combat.turnOrder[action.turnIndex] !== action.actorCombatantKey) fail(new SfProjectCopyText("/source_731499e6b83f66543add1c30",'lastAction行动索引漂移'))
      if (input.modules.actions.version >= 11) {
        if (!Array.isArray(action.targetResolutions)) fail(new SfProjectCopyText("/source_dc8d60d6f7019dd0d1c6ae45",'Action v11战斗lastAction缺少伤害结算'))
        const structuredAction = input.modules.actions.version >= 17
        const resolvedTargets = action.targetResolutions.map((resolution, resolutionIndex) => {
          if (!resolution || typeof resolution !== 'object') fail(((sfDetailP016)=>new SfProjectCopyText("/source_4e1ac272188798144e8d7c0c",`lastAction.targetResolutions[${sfDetailP016}]无效`,{p0:sfDetailP016}))(sfCopyParameter(resolutionIndex)))
          integer(resolution.attack, new SfProjectCopyText("/source_0a8cac8d79b866e802475f4b",'lastAction resolution attack'), 0, 1_000_000_000)
          integer(resolution.defense, new SfProjectCopyText("/source_a666acd73ae787d3b441c867",'lastAction resolution defense'), 0, 1_000_000_000)
          integer(resolution.beforeHealth, new SfProjectCopyText("/source_07be2990c47ed29f33563ce3",'lastAction resolution beforeHealth'), 1, 1_000_000_000)
          integer(resolution.afterHealth, new SfProjectCopyText("/source_878f093cef4d388763390eba",'lastAction resolution afterHealth'), 0, resolution.beforeHealth)
          integer(resolution.appliedDamage, new SfProjectCopyText("/source_709d74728b7ad29f8d4a7555",'lastAction resolution appliedDamage'), 0, resolution.beforeHealth)
          if (resolution.beforeHealth - resolution.appliedDamage !== resolution.afterHealth
            || resolution.defeated !== (resolution.afterHealth === 0)) fail(new SfProjectCopyText("/source_1a41353d0a97bcadf7a393bd",'lastAction伤害结算不自洽'))
          if (structuredAction) integer('skillPower' in resolution ? resolution.skillPower : Number.NaN, new SfProjectCopyText("/source_73401f764d762a738dad328e",'lastAction resolution skillPower'), -1_000_000_000, 1_000_000_000)
          else if ('skillPower' in resolution) fail(new SfProjectCopyText("/source_bfa1b135b8e3e883960a9a87",'Action v11～v16战斗lastAction不能包含skillPower'))
          return resolution.targetCombatantKey
        })
        const actionSkill = action.skillKey ? input.modules.progression.skills.find(item => item.key === action.skillKey) : null
        if (canonicalProductProductionJsonV2(resolvedTargets) !== canonicalProductProductionJsonV2(action.targetCombatantKeys.filter(targetCombatantKey => {
          return actionSkill?.kind === 'attack' && targetCombatantKey !== action.actorCombatantKey
        }))) fail(new SfProjectCopyText("/source_76c75b1d27f2a0f20bca76f1",'lastAction伤害目标与行动目标不一致'))

        const structuredFields = [
          action.mechanicKind,
          action.recoveryResolutions,
          action.resourceResolutions,
          action.statusResolutions,
          action.expiredStatusKeys,
        ]
        if (structuredAction) {
          if (!runtimeV2 || input.modules.progression.version !== 2) fail(new SfProjectCopyText("/source_b2fc70f470ec30d99a47d2c5",'Action v17 lastAction必须属于CombatRuntimeState v2'))
          if (!Array.isArray(action.recoveryResolutions) || !Array.isArray(action.resourceResolutions)
            || !Array.isArray(action.statusResolutions) || !Array.isArray(action.expiredStatusKeys)) {
            fail(new SfProjectCopyText("/source_1b8a136d6d5fcac1913ea8e6",'Action v17战斗lastAction缺少结构化结算'))
          }
          const structuredSkill = action.skillKey
            ? input.modules.progression.skills.find(item => item.key === action.skillKey) ?? fail(new SfProjectCopyText("/source_1c5867def5d4741deb318c2e",'Action v17 lastAction技能不存在'))
            : null
          const mechanicKind = structuredSkill?.mechanic.kind === 'passive-static'
            ? fail(new SfProjectCopyText("/source_12dbbddde1a78c672acda4bf",'lastAction不能主动执行passive-static技能'))
            : structuredSkill?.mechanic.kind ?? null
          if (action.mechanicKind !== mechanicKind
            || ((action.kind === 'item' || action.kind === 'escape') !== (mechanicKind == null))
            || (action.kind === 'basic-attack' && mechanicKind !== 'attack')
            || (action.kind === 'enemy-skill' && mechanicKind === 'resource')) {
            fail(new SfProjectCopyText("/source_7d580b5c0377bf501969d2dc",'lastAction行动与mechanicKind不一致'))
          }
          if ((mechanicKind === 'attack') !== (action.targetResolutions.length > 0)
            || (mechanicKind === 'recovery') !== (action.recoveryResolutions.length === 1)
            || (mechanicKind === 'resource') !== (action.resourceResolutions.length === 1)
            || (mechanicKind !== 'status' && action.statusResolutions.length > 0)) {
            fail(new SfProjectCopyText("/source_009320c58851ea1cb4d84e23",'lastAction结构化结算数量无效'))
          }
          if (mechanicKind === 'recovery') {
            const resolution = action.recoveryResolutions[0]
            const maximumHealth = integer(resolution.maximumHealth, new SfProjectCopyText("/source_2aa92261c1ed433b51fa9cae",'lastAction recovery maximumHealth'), 1, 1_000_000_000)
            const beforeHealth = integer(resolution.beforeHealth, new SfProjectCopyText("/source_cec80aeb6548d011156a2b12",'lastAction recovery beforeHealth'), 1, maximumHealth)
            const afterHealth = integer(resolution.afterHealth, new SfProjectCopyText("/source_1c97750d91c769d2c7d6d037",'lastAction recovery afterHealth'), beforeHealth, maximumHealth)
            const baseAmount = integer(resolution.baseAmount, new SfProjectCopyText("/source_e8a045ca08f606734eba1a8a",'lastAction recovery baseAmount'), 0, 1_000_000_000)
            const scalingValue = integer(resolution.scalingValue, new SfProjectCopyText("/source_1d6a728bf727ac9f7ce9133f",'lastAction recovery scalingValue'), 0, 1_000_000_000)
            const numerator = integer(resolution.scalingNumerator, new SfProjectCopyText("/source_32a6c58afb44f494269e2341",'lastAction recovery scalingNumerator'), 0, 100)
            const denominator = integer(resolution.scalingDenominator, new SfProjectCopyText("/source_f16805719599f0e1ed2ed4af",'lastAction recovery scalingDenominator'), 1, 100)
            const skillPower = integer(resolution.skillPower, new SfProjectCopyText("/source_53cdad09736d87feb5f52cfa",'lastAction recovery skillPower'), -1_000_000_000, 1_000_000_000)
            const requested = integer(resolution.requestedRecovery, new SfProjectCopyText("/source_5a359e40ae51f5b147434e5e",'lastAction recovery requestedRecovery'), 0, 1_000_000_000)
            const applied = integer(resolution.appliedRecovery, new SfProjectCopyText("/source_bc1b29fcef04be3f0158d8c3",'lastAction recovery appliedRecovery'), 0, 1_000_000_000)
            if (resolution.targetCombatantKey !== action.actorCombatantKey
              || !['power', 'vitality', 'agility'].includes(resolution.scalingAttribute)
              || requested !== Math.max(0, baseAmount + Math.floor(scalingValue * numerator / denominator) + skillPower)
              || afterHealth !== Math.min(maximumHealth, beforeHealth + requested)
              || applied !== afterHealth - beforeHealth) fail(new SfProjectCopyText("/source_47175636c17a766cb32b24a7",'lastAction recovery结算不自洽'))
          }
          if (mechanicKind === 'resource') {
            const resolution = action.resourceResolutions[0]
            const maximum = integer(resolution.maximumSkillResource, new SfProjectCopyText("/source_f306b4042f006c42e0460e96",'lastAction resource maximumSkillResource'), 0, 1_000_000_000)
            const before = integer(resolution.beforeSkillResource, new SfProjectCopyText("/source_2cb6cde0c3224ec46a1c3096",'lastAction resource beforeSkillResource'), 0, maximum)
            const after = integer(resolution.afterSkillResource, new SfProjectCopyText("/source_0a87fd1dc8f6b0c2aedaf90b",'lastAction resource afterSkillResource'), before, maximum)
            const baseAmount = integer(resolution.baseAmount, new SfProjectCopyText("/source_dc8cf6a587f27add13514858",'lastAction resource baseAmount'), 0, 1_000_000_000)
            const scalingValue = integer(resolution.scalingValue, new SfProjectCopyText("/source_2394e71118768ce49cd8cfd2",'lastAction resource scalingValue'), 0, 1_000_000_000)
            const numerator = integer(resolution.scalingNumerator, new SfProjectCopyText("/source_4851759a5eff5069375a0107",'lastAction resource scalingNumerator'), 0, 100)
            const denominator = integer(resolution.scalingDenominator, new SfProjectCopyText("/source_cabb76ee2e408a0fc1ee4586",'lastAction resource scalingDenominator'), 1, 100)
            const skillPower = integer(resolution.skillPower, new SfProjectCopyText("/source_6f5bef2b2a8e94432be572aa",'lastAction resource skillPower'), -1_000_000_000, 1_000_000_000)
            const requested = integer(resolution.requestedRecovery, new SfProjectCopyText("/source_7f0c845c7ba9d622f9cc57e8",'lastAction resource requestedRecovery'), 0, 1_000_000_000)
            const applied = integer(resolution.appliedRecovery, new SfProjectCopyText("/source_5461b8df0ca0657152471dda",'lastAction resource appliedRecovery'), 0, 1_000_000_000)
            if (resolution.targetCombatantKey !== 'player' || action.actorCombatantKey !== 'player'
              || !['power', 'vitality', 'agility'].includes(resolution.scalingAttribute)
              || requested !== Math.max(0, baseAmount + Math.floor(scalingValue * numerator / denominator) + skillPower)
              || after !== Math.min(maximum, before + requested) || applied !== after - before) {
              fail(new SfProjectCopyText("/source_eab5e3162a3954a183bbdbaf",'lastAction resource结算不自洽'))
            }
          }
          if (mechanicKind === 'status') {
            const statusTargets = action.statusResolutions.map((resolution, index) => {
              if (!resolution || typeof resolution !== 'object'
                || !['applied', 'rejected', 'refreshed', 'stacked', 'max-stacks'].includes(resolution.outcome)
                || !input.modules.progression.statuses.some(status => status.key === resolution.statusKey)) {
                fail(((sfDetailP017)=>new SfProjectCopyText("/source_0c649c11cd5e147d43d044c5",`lastAction.statusResolutions[${sfDetailP017}]无效`,{p0:sfDetailP017}))(sfCopyParameter(index)))
              }
              if ((resolution.beforeStatus && resolution.beforeStatus.statusKey !== resolution.statusKey)
                || (resolution.afterStatus && resolution.afterStatus.statusKey !== resolution.statusKey)
                || (resolution.outcome === 'applied' && (resolution.beforeStatus != null || resolution.afterStatus == null))
                || ((resolution.outcome === 'rejected' || resolution.outcome === 'max-stacks')
                  && canonicalProductProductionJsonV2(resolution.beforeStatus) !== canonicalProductProductionJsonV2(resolution.afterStatus))
                || ((resolution.outcome === 'refreshed' || resolution.outcome === 'stacked')
                  && (resolution.beforeStatus == null || resolution.afterStatus == null))) {
                fail(((sfDetailP018)=>new SfProjectCopyText("/source_9fd02b66fe6ae14cd7b92722",`lastAction.statusResolutions[${sfDetailP018}]不自洽`,{p0:sfDetailP018}))(sfCopyParameter(index)))
              }
              return resolution.targetCombatantKey
            })
            if (canonicalProductProductionJsonV2(statusTargets) !== canonicalProductProductionJsonV2(action.targetCombatantKeys)) {
              fail(new SfProjectCopyText("/source_4f6a857c0dbb448db740d8b7",'lastAction status目标与行动目标不一致'))
            }
          }
          if (new Set(action.expiredStatusKeys).size !== action.expiredStatusKeys.length
            || action.expiredStatusKeys.some(statusKey => !input.modules.progression.statuses.some(status => status.key === statusKey))) {
            fail(new SfProjectCopyText("/source_e13c41acbe2f5a710079e92b",'lastAction到期状态无效'))
          }
        } else if (structuredFields.some(field => field !== undefined)) {
          fail(new SfProjectCopyText("/source_16ed8eb594be8dc5773496f7",'Action v11～v16战斗lastAction不能包含结构化结算'))
        }
      } else if (action.targetResolutions !== undefined) fail(new SfProjectCopyText("/source_a1b2d69d5c6a54451215ff91",'Action v10战斗lastAction不能包含伤害结算'))
    }
  } else if (combat.cooldownUntilRoundBySkillKey != null || combat.lastAction !== undefined) fail(new SfProjectCopyText("/source_5a2e34afae6e2837dfe7a088",'旧战斗投影不能包含Action v10字段'))
  const expectedOrder = orderFor({ playerInitiative, enemies: combat.enemies })
  if (!Array.isArray(combat.turnOrder) || canonicalProductProductionJsonV2(combat.turnOrder) !== canonicalProductProductionJsonV2(expectedOrder)) fail(new SfProjectCopyText("/source_e97b2d7664974396f69d64c7",'战斗回合顺序漂移'))
  const round = integer(combat.round, 'combat.round', 0, 100_000)
  const phase = combat.phase
  const terminal = ['victory', 'defeat', 'escaped'].includes(combat.status)
  if (terminal !== (phase === 'terminal')) fail(new SfProjectCopyText("/source_8b47db9c94a16e46cc9a9189",'战斗终态与阶段不一致'))
  if (!terminal && combat.status !== 'active') fail(new SfProjectCopyText("/source_ecd03a85d690a46f7d120790",'进行中战斗status无效'))
  if (phase === 'started') {
    if (round !== 0 || combat.turnIndex !== null || combat.activeCombatantKey !== null) fail(new SfProjectCopyText("/source_941f4948167e6f95b59cb222",'started阶段游标无效'))
  } else if (phase === 'round-start' || phase === 'round-end' || phase === 'terminal') {
    if (round < 1 || combat.turnIndex !== null || combat.activeCombatantKey !== null) fail(((sfDetailP019)=>new SfProjectCopyText("/source_40b22251d6022ec6ec0e685f",`${sfDetailP019}阶段游标无效`,{p0:sfDetailP019}))(sfCopyParameter(phase)))
  } else if (phase === 'actor-turn' || phase === 'action-resolved') {
    if (round < 1 || combat.turnIndex == null || combat.activeCombatantKey == null) fail(((sfDetailP020)=>new SfProjectCopyText("/source_8bd357f8197851f423e37c9b",`${sfDetailP020}阶段缺少行动者`,{p0:sfDetailP020}))(sfCopyParameter(phase)))
    const turnIndex = integer(combat.turnIndex, 'combat.turnIndex', 0, combat.turnOrder.length - 1)
    if (combat.turnOrder[turnIndex] !== combat.activeCombatantKey || !alive(combat, input.state.player.health, combat.activeCombatantKey)) fail(((sfDetailP021)=>new SfProjectCopyText("/source_db79aac4f8d09b16c3e3c1a1",`${sfDetailP021}行动者无效`,{p0:sfDetailP021}))(sfCopyParameter(phase)))
  } else fail(new SfProjectCopyText("/source_a53706d4ecb534cc637ecd69",'战斗phase无效'))
  if (runtimeV2) {
    if (input.modules.progression.version !== 2) fail(new SfProjectCopyText("/source_7019ef25062603c4d6d551f9",'CombatRuntimeState v2必须搭配Progression v2'))
    validateTextOpenWorldCombatStatusStateV2({ combat, progression: input.modules.progression })
    if (terminal && Object.values(combat.statusInstancesByCombatantKey).some(instances => instances.length > 0)) {
      fail(new SfProjectCopyText("/source_e3dbdf27568bacf28ae01470",'CombatRuntimeState v2终态必须清空战斗状态'))
    }
  }
  return combat
}

export function createTextOpenWorldCombatStateMachineV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
  parsedModules?: TextOpenWorldParsedModulesV1,
) {
  const modules = parsedModules ?? parseTextOpenWorldModulesV1(value)
  const definitions = createTextOpenWorldCombatDefinitionCatalogV1(value, modules)
  const initialize = (input: {
    state: TextOpenWorldEffectStateV1
    encounterKey: string
    instanceKey: string
  }): TextOpenWorldModernCombatRuntimeState => {
    if (input.state.player.health <= 0 || input.state.combat?.status === 'active') fail(new SfProjectCopyText("/source_e64d44079fcb59b5e6c136ce",'当前不能开始新战斗'))
    if (typeof input.instanceKey !== 'string' || !input.instanceKey || input.instanceKey.length > 200) fail(new SfProjectCopyText("/source_e7b936c39739e86dd8661c11",'combat instanceKey无效'))
    const encounter = definitions.getEncounter(input.encounterKey) ?? fail(((sfDetailP022)=>new SfProjectCopyText("/source_ff7dbec152fcbf8fc753ca5a",`遭遇不存在:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(input.encounterKey)))
    const playerStats = deriveTextOpenWorldPlayerStatsFromModulesV1({
      modules,
      level: input.state.player.level,
      attributes: input.state.player.attributes,
      equippedItemKeyBySlot: deriveTextOpenWorldEquippedItemKeysV1(modules, input.state.inventory),
    })
    const enemies = expectedEnemies(modules, encounter.key)
    const baseCombat: Omit<TextOpenWorldCombatRuntimeStateV1, 'version'> = {
      instanceKey: input.instanceKey,
      encounterKey: encounter.key,
      status: 'active',
      phase: 'started',
      round: 0,
      turnIndex: null,
      activeCombatantKey: null,
      playerInitiative: playerStats.initiative,
      turnOrder: [],
      ...(modules.actions.version >= 10 ? { cooldownUntilRoundBySkillKey: {}, lastAction: null } : {}),
      enemies,
    }
    const combat: TextOpenWorldModernCombatRuntimeState = modules.combat.sourceVersion === 4
      ? {
          ...baseCombat,
          version: 2,
          actorTurnOrdinalByCombatantKey: {},
          statusInstancesByCombatantKey: {},
        }
      : { ...baseCombat, version: 1 }
    combat.turnOrder = orderFor(combat)
    if (isTextOpenWorldCombatRuntimeStateV2(combat)) {
      combat.actorTurnOrdinalByCombatantKey = Object.fromEntries(combat.turnOrder.map(combatantKey => [combatantKey, 0]))
      combat.statusInstancesByCombatantKey = Object.fromEntries(combat.turnOrder.map(combatantKey => [combatantKey, []]))
    }
    const state = structuredClone(input.state)
    state.combat = combat
    validateTextOpenWorldCombatRuntimeStateV1({ modules, state })
    return combat
  }

  const prepare = (input: {
    state: TextOpenWorldEffectStateV1
    intent: TextOpenWorldCombatTransitionIntentV1
  }): TextOpenWorldCombatTransitionAuthorizationV1 => {
    const combat = validateTextOpenWorldCombatRuntimeStateV1({ modules, state: input.state }) ?? fail(new SfProjectCopyText("/source_de15089f3951600f0bad2cb6",'当前没有Combat v2战斗'))
    if (combat.status !== 'active') fail(new SfProjectCopyText("/source_15d04635cdb2bde4c0f7050f",'战斗已进入终态'))
    let afterStatus: TextOpenWorldModernCombatRuntimeState['status'] = combat.status
    let afterPhase: TextOpenWorldModernCombatRuntimeState['phase'] = combat.phase
    let afterRound = combat.round
    let afterTurnIndex = combat.turnIndex
    let afterActiveCombatantKey = combat.activeCombatantKey
    let removedPlayerStatusKeys: string[] = []
    if (input.intent === 'begin-round') {
      if (!['started', 'round-end'].includes(combat.phase)) fail(new SfProjectCopyText("/source_785154b221e5360e5da2a9b9",'只有started或round-end可以开始新回合'))
      afterPhase = 'round-start'; afterRound += 1; afterTurnIndex = null; afterActiveCombatantKey = null
    } else if (input.intent === 'begin-turn') {
      if (combat.phase !== 'round-start') fail(new SfProjectCopyText("/source_fe8cff0f44d324d280e45646",'只有round-start可以开始行动者回合'))
      const firstIndex = combat.turnOrder.findIndex(combatantKey => alive(combat, input.state.player.health, combatantKey))
      if (firstIndex < 0) fail(new SfProjectCopyText("/source_ba853adb46e433e551dd34c6",'当前没有可行动战斗参与者'))
      afterPhase = 'actor-turn'; afterTurnIndex = firstIndex; afterActiveCombatantKey = combat.turnOrder[firstIndex]
    } else if (input.intent === 'complete-turn') {
      if (combat.phase !== 'actor-turn') fail(new SfProjectCopyText("/source_740fd496e23503d52ddedf3a",'只有actor-turn可以完成行动'))
      afterPhase = 'action-resolved'
    } else if (input.intent === 'advance-turn') {
      if (combat.phase !== 'action-resolved' || combat.turnIndex == null) fail(new SfProjectCopyText("/source_2e28edd9b3e9502a48f99b38",'只有action-resolved可以推进回合'))
      const nextIndex = combat.turnOrder.findIndex((combatantKey, index) => index > combat.turnIndex! && alive(combat, input.state.player.health, combatantKey))
      if (nextIndex < 0) {
        afterPhase = 'round-end'; afterTurnIndex = null; afterActiveCombatantKey = null
      } else {
        afterPhase = 'actor-turn'; afterTurnIndex = nextIndex; afterActiveCombatantKey = combat.turnOrder[nextIndex]
      }
    } else {
      if (combat.phase !== 'action-resolved') fail(new SfProjectCopyText("/source_c06a100b89408c686d383097",'战斗只能在行动结算后进入终态'))
      const outcome = input.intent === 'finish-victory' ? 'victory' : input.intent === 'finish-defeat' ? 'defeat' : 'escaped'
      if (modules.actions.version >= 11) {
        if (outcome === 'victory' && (input.state.player.health <= 0 || combat.enemies.some(enemy => !enemy.defeated))) fail(new SfProjectCopyText("/source_b93075dd9e259faeef991dc6",'只有击败全部敌人后才能胜利'))
        if (outcome === 'defeat' && input.state.player.health > 0) fail(new SfProjectCopyText("/source_521ca00b0e85a6bff3b4ee71",'只有玩家生命归零后才能战败'))
        if (outcome === 'escaped' && combat.lastAction?.kind !== 'escape') fail(new SfProjectCopyText("/source_664741380c0ab24832fae1d4",'只有已结算逃跑行动才能退出战斗'))
        if (modules.combat.sourceVersion === 3) {
          removedPlayerStatusKeys = modules.combat.transientPlayerStatusKeys.filter(statusKey => input.state.player.statusKeys.includes(statusKey))
        }
      }
      if (outcome === 'escaped') {
        const encounter = modules.combat.encounters.find(item => item.key === combat.encounterKey)!
        if (!encounter.escapePolicy.allowed) fail(new SfProjectCopyText("/source_fd5feefc1cca500c6d0a65f2",'该遭遇不允许逃跑'))
      }
      afterStatus = outcome; afterPhase = 'terminal'; afterTurnIndex = null; afterActiveCombatantKey = null
    }
    let afterActorTurnOrdinalByCombatantKey: Record<string, number> | undefined
    let afterStatusInstancesByCombatantKey: TextOpenWorldCombatRuntimeStateV2['statusInstancesByCombatantKey'] | undefined
    if (isTextOpenWorldCombatRuntimeStateV2(combat)) {
      if (modules.progression.version !== 2) fail(new SfProjectCopyText("/source_0d78b5832b058f93128b7850",'CombatRuntimeState v2缺少Progression v2'))
      let nextCombat: TextOpenWorldCombatRuntimeStateV2 = {
        ...structuredClone(combat),
        status: afterStatus,
        phase: afterPhase,
        round: afterRound,
        turnIndex: afterTurnIndex,
        activeCombatantKey: afterActiveCombatantKey,
      }
      if (input.intent === 'complete-turn') {
        const completedCombatantKey = combat.activeCombatantKey ?? fail(new SfProjectCopyText("/source_9deb9880c1837db485d288e4",'完成行动缺少战斗员'))
        nextCombat = settleTextOpenWorldCombatStatusesAfterTurnV2({
          combat: nextCombat,
          progression: modules.progression,
          combatantKey: completedCombatantKey,
        }).combat
      }
      if ((input.intent === 'begin-turn' || input.intent === 'advance-turn') && afterPhase === 'actor-turn') {
        const begunCombatantKey = afterActiveCombatantKey ?? fail(new SfProjectCopyText("/source_2a7ba483832cca45342a2849",'开始行动缺少战斗员'))
        nextCombat = beginTextOpenWorldCombatantTurnV2({
          combat: nextCombat,
          progression: modules.progression,
          combatantKey: begunCombatantKey,
        })
      }
      if (afterPhase === 'terminal') {
        nextCombat = clearTextOpenWorldCombatStatusesAtTerminalV2({ combat: nextCombat, progression: modules.progression })
      }
      afterActorTurnOrdinalByCombatantKey = structuredClone(nextCombat.actorTurnOrdinalByCombatantKey)
      afterStatusInstancesByCombatantKey = structuredClone(nextCombat.statusInstancesByCombatantKey)
    }
    return {
      kind: 'combat-transition', instanceKey: combat.instanceKey, encounterKey: combat.encounterKey, intent: input.intent,
      beforePhase: combat.phase, beforeRound: combat.round, beforeTurnIndex: combat.turnIndex,
      beforeActiveCombatantKey: combat.activeCombatantKey,
      afterStatus, afterPhase, afterRound, afterTurnIndex, afterActiveCombatantKey,
      ...(modules.combat.sourceVersion === 3 ? { removedPlayerStatusKeys } : {}),
      ...(isTextOpenWorldCombatRuntimeStateV2(combat) ? {
        combatRuntimeVersion: 2 as const,
        afterActorTurnOrdinalByCombatantKey: afterActorTurnOrdinalByCombatantKey!,
        afterStatusInstancesByCombatantKey: afterStatusInstancesByCombatantKey!,
      } : {}),
    }
  }

  const assertAuthorization = (input: {
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldCombatTransitionAuthorizationV1
  }) => {
    const expected = prepare({ state: input.state, intent: input.authorization.intent })
    if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(input.authorization)) fail(new SfProjectCopyText("/source_476f4014cbd657e90682c86d",'战斗阶段授权与当前状态不一致'))
  }

  const applyAuthorization = (input: {
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldCombatTransitionAuthorizationV1
  }): TextOpenWorldModernCombatRuntimeState => {
    assertAuthorization(input)
    const combat = structuredClone(input.state.combat) as TextOpenWorldModernCombatRuntimeState
    combat.status = input.authorization.afterStatus
    combat.phase = input.authorization.afterPhase
    combat.round = input.authorization.afterRound
    combat.turnIndex = input.authorization.afterTurnIndex
    combat.activeCombatantKey = input.authorization.afterActiveCombatantKey
    if (isTextOpenWorldCombatRuntimeStateV2(combat)) {
      if (input.authorization.combatRuntimeVersion !== 2
        || !input.authorization.afterActorTurnOrdinalByCombatantKey
        || !input.authorization.afterStatusInstancesByCombatantKey) {
        fail(new SfProjectCopyText("/source_891546fa835702bf89ad056c",'CombatRuntimeState v2阶段授权缺少状态快照'))
      }
      combat.actorTurnOrdinalByCombatantKey = structuredClone(input.authorization.afterActorTurnOrdinalByCombatantKey)
      combat.statusInstancesByCombatantKey = structuredClone(input.authorization.afterStatusInstancesByCombatantKey)
    } else if (input.authorization.combatRuntimeVersion !== undefined
      || input.authorization.afterActorTurnOrdinalByCombatantKey !== undefined
      || input.authorization.afterStatusInstancesByCombatantKey !== undefined) {
      fail(new SfProjectCopyText("/source_a113cedbaee9a8a4bc979252",'旧CombatRuntimeState不能应用v2状态快照'))
    }
    if (input.authorization.removedPlayerStatusKeys) {
      const removed = new Set(input.authorization.removedPlayerStatusKeys)
      input.state.player.statusKeys = input.state.player.statusKeys.filter(statusKey => !removed.has(statusKey))
    }
    const state = structuredClone(input.state)
    state.combat = combat
    if (combat.status === 'defeat') state.player.health = 0
    validateTextOpenWorldCombatRuntimeStateV1({ modules, state })
    return combat
  }

  const nextSystemIntent = (state: TextOpenWorldEffectStateV1): TextOpenWorldCombatTransitionIntentV1 | null => {
    const combat = validateTextOpenWorldCombatRuntimeStateV1({ modules, state })
    if (!combat || combat.status !== 'active') return null
    if (combat.phase === 'started' || combat.phase === 'round-end') return 'begin-round'
    if (combat.phase === 'round-start') return 'begin-turn'
    if (combat.phase === 'action-resolved') {
      if (combat.lastAction?.kind === 'escape') return 'finish-escaped'
      if (modules.actions.version >= 11 && state.player.health === 0) return 'finish-defeat'
      if (modules.actions.version >= 11 && combat.enemies.every(enemy => enemy.defeated)) return 'finish-victory'
      return 'advance-turn'
    }
    return null
  }

  return { initialize, prepare, assertAuthorization, applyAuthorization, nextSystemIntent }
}
