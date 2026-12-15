import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldProgressionModuleV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'

type Skill = TextOpenWorldProgressionModuleV1['skills'][number]
type Status = TextOpenWorldProgressionModuleV1['statuses'][number]

export type TextOpenWorldSkillUnavailableReasonV1 =
  | 'not-learned' | 'passive' | 'resource-insufficient' | 'cooldown-active' | 'condition-unsatisfied'

export interface TextOpenWorldSkillProjectionV1 {
  skill: Skill
  learned: boolean
  available: boolean
  unavailableReasons: TextOpenWorldSkillUnavailableReasonV1[]
  cooldownRemainingTurns: number
  unsatisfiedConditionKeys: string[]
}

export interface TextOpenWorldPreparedSkillUseV1 {
  skillKey: string
  target: Skill['target']
  scalingAttribute: Skill['scalingAttribute']
  resourceCost: number
  cooldownTurns: number
  effectKeys: string[]
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_5ebfe50dc71cf68694726bcc", `[text-open-world-skills] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function clone<T>(value: T): T { return structuredClone(value) }

export function createTextOpenWorldSkillCatalogV1(runtimePackage: TextOpenWorldRuntimePackageV1 | string | unknown) {
  const modules = parseTextOpenWorldModulesV1(runtimePackage)
  const skills = modules.progression.skills
  const statuses = modules.progression.statuses
  const skillByKey = new Map(skills.map(skill => [skill.key, skill]))
  const statusByKey = new Map(statuses.map(status => [status.key, status]))

  const project = (input: {
    learnedSkillKeys: string[]
    skillResource: number
    cooldownRemainingTurnsBySkillKey?: Record<string, number>
    conditionResults?: Record<string, boolean>
  }): TextOpenWorldSkillProjectionV1[] => {
    if (!Array.isArray(input.learnedSkillKeys) || new Set(input.learnedSkillKeys).size !== input.learnedSkillKeys.length) fail(new SfProjectCopyText("/source_be94f028a3fe19fd2ae5fd81",'learnedSkillKeys必须是无重复数组'))
    input.learnedSkillKeys.forEach(key => { if (!skillByKey.has(key)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_63ef9299aa31ae0c0d1188c1",`已学技能不存在:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(key))) })
    if (typeof input.skillResource !== 'number' || !Number.isFinite(input.skillResource) || input.skillResource < 0) fail(new SfProjectCopyText("/source_3ead366eccb2eec4cddad628",'skillResource无效'))
    const cooldowns = input.cooldownRemainingTurnsBySkillKey ?? {}
    for (const [key, value] of Object.entries(cooldowns)) {
      if (!skillByKey.has(key)) fail(((sfDetailP02)=>new SfProjectCopyText("/source_097a5c6f4127a7017f737c4d",`冷却引用未知技能:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(key)))
      if (!Number.isSafeInteger(value) || value < 0) fail(((sfDetailP03)=>new SfProjectCopyText("/source_bc0563d6488b95dbe7e843a0",`技能冷却无效:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(key)))
    }
    const conditions = input.conditionResults ?? {}
    return skills.map(skill => {
      const learned = input.learnedSkillKeys.includes(skill.key)
      const cooldownRemainingTurns = cooldowns[skill.key] ?? 0
      const unsatisfiedConditionKeys = skill.useConditionKeys.filter(key => conditions[key] !== true)
      const unavailableReasons: TextOpenWorldSkillUnavailableReasonV1[] = []
      if (!learned) unavailableReasons.push('not-learned')
      if (skill.activation === 'passive') unavailableReasons.push('passive')
      if (input.skillResource < skill.resourceCost) unavailableReasons.push('resource-insufficient')
      if (cooldownRemainingTurns > 0) unavailableReasons.push('cooldown-active')
      if (unsatisfiedConditionKeys.length) unavailableReasons.push('condition-unsatisfied')
      return {
        skill: clone(skill), learned, available: unavailableReasons.length === 0,
        unavailableReasons, cooldownRemainingTurns, unsatisfiedConditionKeys,
      }
    })
  }

  const prepare = (input: Parameters<typeof project>[0] & { skillKey: string }): TextOpenWorldPreparedSkillUseV1 => {
    const projection = project(input).find(item => item.skill.key === input.skillKey) ?? fail(((sfDetailP04)=>new SfProjectCopyText("/source_e028cd091b9d91f26bd8ee44",`技能不存在:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(input.skillKey)))
    if (!projection.available) fail(((sfDetailP05)=>new SfProjectCopyText("/source_b55e304f42efd5d1b6807b7d",`技能当前不可用:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(projection.unavailableReasons.join(','))))
    return {
      skillKey: projection.skill.key, target: projection.skill.target, scalingAttribute: projection.skill.scalingAttribute,
      resourceCost: projection.skill.resourceCost, cooldownTurns: projection.skill.cooldownTurns,
      effectKeys: [...projection.skill.effectKeys],
    }
  }

  const projectStatuses = (activeStatusKeys: string[]): Array<{ status: Status; active: boolean }> => {
    if (!Array.isArray(activeStatusKeys) || new Set(activeStatusKeys).size !== activeStatusKeys.length) fail(new SfProjectCopyText("/source_1461e5181e4a00563e6a4b10",'activeStatusKeys必须是无重复数组'))
    activeStatusKeys.forEach(key => { if (!statusByKey.has(key)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_483b02dafc64a1b47a5acff7",`状态不存在:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(key))) })
    return statuses.map(status => ({ status: clone(status), active: activeStatusKeys.includes(status.key) }))
  }

  return {
    list: (): Skill[] => clone(skills),
    get: (skillKey: string): Skill | null => skillByKey.has(skillKey) ? clone(skillByKey.get(skillKey)!) : null,
    project,
    prepare,
    listStatuses: (): Status[] => clone(statuses),
    projectStatuses,
  }
}
