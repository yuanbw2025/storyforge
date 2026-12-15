import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldCombatRuntimeStateV2,
  TextOpenWorldCombatStatModifierV2,
  TextOpenWorldProgressionModuleV2,
} from '../types'

export type TextOpenWorldCombatStatusApplyOutcomeV2 =
  | 'applied'
  | 'rejected'
  | 'refreshed'
  | 'stacked'
  | 'max-stacks'

export interface TextOpenWorldCombatModifierTotalsV2 {
  attack: number
  defense: number
  skillPower: number
  criticalChanceBasisPoints: number
}

const MODIFIER_STATS = ['attack', 'defense', 'skillPower', 'criticalChanceBasisPoints'] as const

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_25eca3bfeacc7966ce526aab", `[text-open-world-combat-status] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

function safeInteger(value: number, label: string | SfProjectCopyFragment): number {
  if (!Number.isSafeInteger(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_391589d0eeeac9d5617f7594",`${sfDetailP0}必须是安全整数`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value
}

function sameKeys(left: readonly string[], right: readonly string[]): boolean {
  const a = [...left].sort()
  const b = [...right].sort()
  return a.length === b.length && a.every((value, index) => value === b[index])
}

function definitionFor(progression: TextOpenWorldProgressionModuleV2, statusKey: string) {
  return progression.statuses.find(status => status.key === statusKey) ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_38b233ec4da9df2735ea2aa7",`状态定义不存在:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(statusKey)))
}

function emptyTotals(): TextOpenWorldCombatModifierTotalsV2 {
  return { attack: 0, defense: 0, skillPower: 0, criticalChanceBasisPoints: 0 }
}

function addModifiers(
  totals: TextOpenWorldCombatModifierTotalsV2,
  modifiers: readonly TextOpenWorldCombatStatModifierV2[],
  multiplier: number,
) {
  for (const modifier of modifiers) {
    if (!MODIFIER_STATS.includes(modifier.stat)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b83dc0912cf72e06c3c479f9",`修正属性无效:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(String(modifier.stat))))
    if (modifier.operation !== 'add-flat') fail(((sfDetailP04)=>new SfProjectCopyText("/source_061d18dbc42d88a3087de490",`修正操作无效:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(String(modifier.operation))))
    const amount = safeInteger(modifier.amount, ((sfDetailP05)=>new SfProjectCopyText("/source_826233e49720bb90649d03af",`修正值${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(modifier.stat)))
    const delta = safeInteger(amount * multiplier, ((sfDetailP06)=>new SfProjectCopyText("/source_826233e49720bb90649d03af",`修正值${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(modifier.stat)))
    totals[modifier.stat] = safeInteger(totals[modifier.stat] + delta, ((sfDetailP07)=>new SfProjectCopyText("/source_ff0711e4792eb07f699b4652",`累计修正值${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(modifier.stat)))
  }
}

export function isTextOpenWorldCombatRuntimeStateV2(value: unknown): value is TextOpenWorldCombatRuntimeStateV2 {
  return Boolean(value && typeof value === 'object' && (value as { version?: unknown }).version === 2)
}

/** Validates only CombatRuntimeState v2 additions; the v1 state machine retains ownership of shared fields. */
export function validateTextOpenWorldCombatStatusStateV2(input: {
  combat: unknown
  progression: TextOpenWorldProgressionModuleV2
}): TextOpenWorldCombatRuntimeStateV2 {
  if (!isTextOpenWorldCombatRuntimeStateV2(input.combat)) fail(new SfProjectCopyText("/source_f897bfc9f531a9afa329582c",'必须提供CombatRuntimeState v2'))
  const combat = input.combat
  const combatantKeys = combat.turnOrder
  if (!Array.isArray(combatantKeys) || !combatantKeys.length
    || combatantKeys.some(combatantKey => typeof combatantKey !== 'string' || !combatantKey)
    || new Set(combatantKeys).size !== combatantKeys.length) {
    fail(new SfProjectCopyText("/source_88dead38924283226f51fe60",'turnOrder必须是非空且不重复的战斗员列表'))
  }
  if (!combat.actorTurnOrdinalByCombatantKey || typeof combat.actorTurnOrdinalByCombatantKey !== 'object'
    || Array.isArray(combat.actorTurnOrdinalByCombatantKey)
    || !sameKeys(Object.keys(combat.actorTurnOrdinalByCombatantKey), combatantKeys)) {
    fail(new SfProjectCopyText("/source_3cb3caa263f62a84a4e02829",'actorTurnOrdinalByCombatantKey必须完整覆盖turnOrder'))
  }
  if (!combat.statusInstancesByCombatantKey || typeof combat.statusInstancesByCombatantKey !== 'object'
    || Array.isArray(combat.statusInstancesByCombatantKey)
    || !sameKeys(Object.keys(combat.statusInstancesByCombatantKey), combatantKeys)) {
    fail(new SfProjectCopyText("/source_79ec82fbac7ee14c48742f45",'statusInstancesByCombatantKey必须完整覆盖turnOrder'))
  }
  for (const combatantKey of combatantKeys) {
    const ordinal = safeInteger(combat.actorTurnOrdinalByCombatantKey[combatantKey], ((sfDetailP08)=>new SfProjectCopyText("/source_3cb60fda1e458355a7dca2ee",`${sfDetailP08}行动序号`,{p0:sfDetailP08}))(sfCopyParameter(combatantKey)))
    if (ordinal < 0) fail(((sfDetailP09)=>new SfProjectCopyText("/source_f9df2000ac2e737e6895bf5b",`${sfDetailP09}行动序号不能为负数`,{p0:sfDetailP09}))(sfCopyParameter(combatantKey)))
    const instances = combat.statusInstancesByCombatantKey[combatantKey]
    if (!Array.isArray(instances)) fail(((sfDetailP010)=>new SfProjectCopyText("/source_e85b180d1390b66b452870da",`${sfDetailP010}状态实例必须是数组`,{p0:sfDetailP010}))(sfCopyParameter(combatantKey)))
    if (instances.some(instance => !instance || typeof instance !== 'object' || Array.isArray(instance))) {
      fail(((sfDetailP011)=>new SfProjectCopyText("/source_5302d347c521748c70cf0aeb",`${sfDetailP011}状态实例必须是对象`,{p0:sfDetailP011}))(sfCopyParameter(combatantKey)))
    }
    if (new Set(instances.map(instance => instance.statusKey)).size !== instances.length) {
      fail(((sfDetailP012)=>new SfProjectCopyText("/source_999873b4a309a4ebcfc6df33",`${sfDetailP012}同一状态只能有一个实例`,{p0:sfDetailP012}))(sfCopyParameter(combatantKey)))
    }
    for (const instance of instances) {
      if (typeof instance.statusKey !== 'string' || !instance.statusKey) fail(((sfDetailP013)=>new SfProjectCopyText("/source_113b42c48ecaab7a44f0ce1a",`${sfDetailP013}状态key无效`,{p0:sfDetailP013}))(sfCopyParameter(combatantKey)))
      const definition = definitionFor(input.progression, instance.statusKey)
      if (typeof instance.sourceCombatantKey !== 'string' || !combatantKeys.includes(instance.sourceCombatantKey)) {
        fail(((sfDetailP014)=>new SfProjectCopyText("/source_47f176d33deea7c394ebcc96",`状态来源战斗员不存在:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(String(instance.sourceCombatantKey))))
      }
      const sourceSkill = input.progression.skills.find(skill => skill.key === instance.sourceSkillKey)
      if (!sourceSkill || sourceSkill.mechanic.kind !== 'status' || sourceSkill.mechanic.statusKey !== instance.statusKey) {
        fail(((sfDetailP015,sfDetailP1)=>new SfProjectCopyText("/source_ccc4d923f480896ed86c1a8d",`状态来源技能不匹配:${sfDetailP015}:${sfDetailP1}`,{p0:sfDetailP015,p1:sfDetailP1}))(sfCopyParameter(String(instance.sourceSkillKey)),sfCopyParameter(instance.statusKey)))
      }
      safeInteger(instance.stacks, sfCopyPath(["",".stacks"],[sfCopyParameter(instance.statusKey)]))
      if (instance.stacks < 1 || instance.stacks > definition.maxStacks) fail(((sfDetailP016)=>new SfProjectCopyText("/source_b6d61fda0905dfe5d31a30e9",`状态叠层越界:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(instance.statusKey)))
      safeInteger(instance.appliedAtActorTurnOrdinal, sfCopyPath(["",".appliedAtActorTurnOrdinal"],[sfCopyParameter(instance.statusKey)]))
      if (instance.appliedAtActorTurnOrdinal < 0 || instance.appliedAtActorTurnOrdinal > ordinal) {
        fail(((sfDetailP017)=>new SfProjectCopyText("/source_c8ef2001f99fd5d826905eea",`状态施加序号无效:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(instance.statusKey)))
      }
      if (definition.duration.clock === 'combat') {
        if (instance.expiresAfterTargetTurnOrdinal !== null) fail(((sfDetailP018)=>new SfProjectCopyText("/source_e506a714273d7dd0d8ffae4d",`整场状态不能声明回合到期点:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(instance.statusKey)))
      } else {
        const expires = safeInteger(instance.expiresAfterTargetTurnOrdinal ?? Number.NaN, sfCopyPath(["",".expiresAfterTargetTurnOrdinal"],[sfCopyParameter(instance.statusKey)]))
        if (expires !== instance.appliedAtActorTurnOrdinal + definition.duration.turns) {
          fail(((sfDetailP019)=>new SfProjectCopyText("/source_a0bfb9ece15f6117f038a3b8",`状态到期点与定义不一致:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(instance.statusKey)))
        }
      }
    }
  }
  return combat
}

export function beginTextOpenWorldCombatantTurnV2(input: {
  combat: TextOpenWorldCombatRuntimeStateV2
  progression: TextOpenWorldProgressionModuleV2
  combatantKey: string
}): TextOpenWorldCombatRuntimeStateV2 {
  validateTextOpenWorldCombatStatusStateV2(input)
  if (!(input.combatantKey in input.combat.actorTurnOrdinalByCombatantKey)) fail(((sfDetailP020)=>new SfProjectCopyText("/source_b85ddbb8632f7be2273eada3",`战斗员不存在:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(input.combatantKey)))
  const combat = structuredClone(input.combat)
  combat.actorTurnOrdinalByCombatantKey[input.combatantKey] = safeInteger(
    combat.actorTurnOrdinalByCombatantKey[input.combatantKey] + 1,
    ((sfDetailP021)=>new SfProjectCopyText("/source_fbe412401c414c4877c1c7f5",`${sfDetailP021}下一行动序号`,{p0:sfDetailP021}))(sfCopyParameter(input.combatantKey)),
  )
  return validateTextOpenWorldCombatStatusStateV2({ combat, progression: input.progression })
}

export function applyTextOpenWorldCombatStatusV2(input: {
  combat: TextOpenWorldCombatRuntimeStateV2
  progression: TextOpenWorldProgressionModuleV2
  targetCombatantKey: string
  sourceCombatantKey: string
  sourceSkillKey: string
}): { combat: TextOpenWorldCombatRuntimeStateV2; outcome: TextOpenWorldCombatStatusApplyOutcomeV2 } {
  validateTextOpenWorldCombatStatusStateV2(input)
  const sourceSkill = input.progression.skills.find(skill => skill.key === input.sourceSkillKey)
  if (!sourceSkill || sourceSkill.mechanic.kind !== 'status') fail(((sfDetailP022)=>new SfProjectCopyText("/source_c65cc63642fb5fdee84469a6",`技能不是状态技能:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(input.sourceSkillKey)))
  if (!(input.targetCombatantKey in input.combat.statusInstancesByCombatantKey)) fail(((sfDetailP023)=>new SfProjectCopyText("/source_ce775b48b7365d04ccc26511",`目标战斗员不存在:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(input.targetCombatantKey)))
  if (!(input.sourceCombatantKey in input.combat.statusInstancesByCombatantKey)) fail(((sfDetailP024)=>new SfProjectCopyText("/source_2fd14ebbe7c3a979d1baac19",`来源战斗员不存在:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(input.sourceCombatantKey)))
  const definition = definitionFor(input.progression, sourceSkill.mechanic.statusKey)
  const combat = structuredClone(input.combat)
  const instances = combat.statusInstancesByCombatantKey[input.targetCombatantKey]
  const existing = instances.find(instance => instance.statusKey === definition.key)
  const ordinal = combat.actorTurnOrdinalByCombatantKey[input.targetCombatantKey]
  const expiresAfterTargetTurnOrdinal = definition.duration.clock === 'combat'
    ? null
    : safeInteger(ordinal + definition.duration.turns, ((sfDetailP025)=>new SfProjectCopyText("/source_ce1687a809b44e8ee931048d",`${sfDetailP025}到期序号`,{p0:sfDetailP025}))(sfCopyParameter(definition.key)))
  if (!existing) {
    instances.push({
      statusKey: definition.key,
      sourceCombatantKey: input.sourceCombatantKey,
      sourceSkillKey: input.sourceSkillKey,
      stacks: 1,
      appliedAtActorTurnOrdinal: ordinal,
      expiresAfterTargetTurnOrdinal,
    })
    return { combat: validateTextOpenWorldCombatStatusStateV2({ combat, progression: input.progression }), outcome: 'applied' }
  }
  if (definition.reapplyPolicy === 'reject') return { combat, outcome: 'rejected' }
  if (definition.reapplyPolicy === 'stack' && existing.stacks >= definition.maxStacks) return { combat, outcome: 'max-stacks' }
  existing.sourceCombatantKey = input.sourceCombatantKey
  existing.sourceSkillKey = input.sourceSkillKey
  existing.appliedAtActorTurnOrdinal = ordinal
  existing.expiresAfterTargetTurnOrdinal = expiresAfterTargetTurnOrdinal
  if (definition.reapplyPolicy === 'stack') existing.stacks += 1
  return {
    combat: validateTextOpenWorldCombatStatusStateV2({ combat, progression: input.progression }),
    outcome: definition.reapplyPolicy === 'stack' ? 'stacked' : 'refreshed',
  }
}

/** Call after the named combatant has completed the currently begun turn. */
export function settleTextOpenWorldCombatStatusesAfterTurnV2(input: {
  combat: TextOpenWorldCombatRuntimeStateV2
  progression: TextOpenWorldProgressionModuleV2
  combatantKey: string
}): { combat: TextOpenWorldCombatRuntimeStateV2; expiredStatusKeys: string[] } {
  validateTextOpenWorldCombatStatusStateV2(input)
  const completedOrdinal = input.combat.actorTurnOrdinalByCombatantKey[input.combatantKey]
  if (!Number.isSafeInteger(completedOrdinal) || completedOrdinal < 1) fail(((sfDetailP026)=>new SfProjectCopyText("/source_f7c3727f9fe735cf3061da95",`战斗员尚未开始行动:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(input.combatantKey)))
  const combat = structuredClone(input.combat)
  const instances = combat.statusInstancesByCombatantKey[input.combatantKey] ?? fail(((sfDetailP027)=>new SfProjectCopyText("/source_b85ddbb8632f7be2273eada3",`战斗员不存在:${sfDetailP027}`,{p0:sfDetailP027}))(sfCopyParameter(input.combatantKey)))
  const expiredStatusKeys = instances
    .filter(instance => instance.expiresAfterTargetTurnOrdinal != null
      && completedOrdinal >= instance.expiresAfterTargetTurnOrdinal)
    .map(instance => instance.statusKey)
  combat.statusInstancesByCombatantKey[input.combatantKey] = instances.filter(
    instance => !expiredStatusKeys.includes(instance.statusKey),
  )
  return {
    combat: validateTextOpenWorldCombatStatusStateV2({ combat, progression: input.progression }),
    expiredStatusKeys,
  }
}

export function clearTextOpenWorldCombatStatusesAtTerminalV2(input: {
  combat: TextOpenWorldCombatRuntimeStateV2
  progression: TextOpenWorldProgressionModuleV2
}): TextOpenWorldCombatRuntimeStateV2 {
  validateTextOpenWorldCombatStatusStateV2(input)
  if (input.combat.phase !== 'terminal' || input.combat.status === 'active') fail(new SfProjectCopyText("/source_71234f933f075b6a08a8a0a2",'只能在战斗终态清空状态'))
  const combat = structuredClone(input.combat)
  for (const combatantKey of combat.turnOrder) combat.statusInstancesByCombatantKey[combatantKey] = []
  return validateTextOpenWorldCombatStatusStateV2({ combat, progression: input.progression })
}

export function deriveTextOpenWorldCombatStatusModifiersV2(input: {
  combat: TextOpenWorldCombatRuntimeStateV2
  progression: TextOpenWorldProgressionModuleV2
  combatantKey: string
}): TextOpenWorldCombatModifierTotalsV2 {
  validateTextOpenWorldCombatStatusStateV2(input)
  const totals = emptyTotals()
  const instances = input.combat.statusInstancesByCombatantKey[input.combatantKey] ?? fail(((sfDetailP028)=>new SfProjectCopyText("/source_b85ddbb8632f7be2273eada3",`战斗员不存在:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(input.combatantKey)))
  for (const instance of instances) {
    addModifiers(totals, definitionFor(input.progression, instance.statusKey).modifiers, instance.stacks)
  }
  return totals
}

export function deriveTextOpenWorldPassiveStaticModifiersV2(input: {
  progression: TextOpenWorldProgressionModuleV2
  learnedSkillKeys: readonly string[]
}): TextOpenWorldCombatModifierTotalsV2 {
  const totals = emptyTotals()
  for (const skillKey of input.learnedSkillKeys) {
    const skill = input.progression.skills.find(candidate => candidate.key === skillKey) ?? fail(((sfDetailP029)=>new SfProjectCopyText("/source_e028cd091b9d91f26bd8ee44",`技能不存在:${sfDetailP029}`,{p0:sfDetailP029}))(sfCopyParameter(skillKey)))
    if (skill.mechanic.kind === 'passive-static') addModifiers(totals, skill.mechanic.modifiers, 1)
  }
  return totals
}
