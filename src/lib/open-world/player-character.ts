import type { LangCode } from "../../i18n/catalog"
import { formatProjectCopyText as sfPlayerText } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldDerivedPlayerStatKeyV1,
  TextOpenWorldSessionProjectionV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'
import {
  deriveTextOpenWorldContextsV1,
  parseTextOpenWorldSessionProjectionV1,
} from './session-projection'
import { createTextOpenWorldSkillCatalogV1 } from './skills'

export type TextOpenWorldPlayerAttributeSemanticV1 = 'power' | 'vitality' | 'agility'
export type TextOpenWorldPlayerSkillAcquisitionKindV1 = 'initial' | 'level' | 'quest'

export interface TextOpenWorldPlayerCharacterIdentityV1 {
  name: string
  pronouns: string
  appearance: string
  background: string
  personality: string
  publicKnowledge: string
  shortGoal: string
  longGoal: string
}

export interface TextOpenWorldPlayerCharacterAttributeV1 {
  semantic: TextOpenWorldPlayerAttributeSemanticV1
  label: string
  value: number
  initialValue: number
  levelGrowth: number
  growthByLevel: Array<{ level: number; value: number }>
}

export interface TextOpenWorldPlayerDerivedStatSourceV1 {
  kind: 'base' | 'level' | 'attribute' | 'equipment'
  label: string
  value: number
  displayValue: string
}

export interface TextOpenWorldPlayerDerivedStatV1 {
  semantic: TextOpenWorldDerivedPlayerStatKeyV1
  label: string
  value: number
  displayValue: string
  sources: TextOpenWorldPlayerDerivedStatSourceV1[]
}

export interface TextOpenWorldPlayerSkillAcquisitionV1 {
  kind: TextOpenWorldPlayerSkillAcquisitionKindV1
  label: string
  level: number | null
  questTitle: string | null
  discovered: boolean
}

export interface TextOpenWorldPlayerSkillV1 {
  title: string
  description: string
  tags: string[]
  learned: boolean
  activation: 'active' | 'passive'
  stateLabel: string
  activationLabel: string
  kindLabel: string
  targetLabel: string
  scalingAttributeLabel: string | null
  resourceCost: number
  cooldownTurns: number
  cooldownRemainingTurns: number
  skillConditionsReady: boolean
  availabilityLabel: string
  unavailableReasons: string[]
  acquisition: TextOpenWorldPlayerSkillAcquisitionV1[]
}

export interface TextOpenWorldPlayerStatusV1 {
  title: string
  description: string
  polarityLabel: string
}

export interface TextOpenWorldPlayerCharacterProjectionV1 {
  identity: TextOpenWorldPlayerCharacterIdentityV1
  progression: {
    initialLevel: number
    level: number
    maximumLevel: number
    experience: number
    experienceIntoLevel: number
    experienceForNextLevel: number | null
    progressRatio: number
    atMaximumLevel: boolean
  }
  resources: {
    health: { label: string; current: number; maximum: number; progressRatio: number }
    skillResource: { label: string; current: number; maximum: number; progressRatio: number }
  }
  attributes: TextOpenWorldPlayerCharacterAttributeV1[]
  derivedStats: TextOpenWorldPlayerDerivedStatV1[]
  skills: TextOpenWorldPlayerSkillV1[]
  statuses: TextOpenWorldPlayerStatusV1[]
}

const ATTRIBUTE_SEMANTICS: TextOpenWorldPlayerAttributeSemanticV1[] = [
  'power',
  'vitality',
  'agility',
]

const DERIVED_STAT_SEMANTICS: TextOpenWorldDerivedPlayerStatKeyV1[] = [
  'maximumHealth',
  'attack',
  'defense',
  'criticalChance',
  'initiative',
  'maximumSkillResource',
]

function DERIVED_STAT_LABELS(locale?: LangCode): Record<TextOpenWorldDerivedPlayerStatKeyV1, string> {
  return {
  maximumHealth: sfPlayerText(locale,"/source_e94c9ea1308e89cbf34f3816",'最大生命'),
  attack: sfPlayerText(locale,"/source_8226ca02ff365b0793dc16f8",'攻击'),
  defense: sfPlayerText(locale,"/source_75ba7a572706c98eaf57aab1",'防御'),
  criticalChance: sfPlayerText(locale,"/source_d4b0baf9557a144096efeb17",'暴击率'),
  initiative: sfPlayerText(locale,"/source_b6d56b94f7bc6a6ee044acb9",'先手'),
  maximumSkillResource: sfPlayerText(locale,"/source_cb5bafdf1c94e6b0490a3c76",'技能资源上限'),
}
}

function BASE_SOURCE_LABELS(locale?: LangCode): Partial<Record<TextOpenWorldDerivedPlayerStatKeyV1, string>> {
  return {
  maximumHealth: sfPlayerText(locale,"/source_86d2e4468f2d3e160a982387",'基础生命'),
  criticalChance: sfPlayerText(locale,"/source_7bc5d3bac8a3ec1d5dcdcfc8",'基础暴击率'),
  maximumSkillResource: sfPlayerText(locale,"/source_e39cec1129edbde351d67454",'基础技能资源'),
}
}

const KNOWN_QUEST_STATUSES = new Set([
  'revealed',
  'accepted',
  'active',
  'suspended',
  'completed',
  'failed',
  'expired',
  'abandoned',
  'withdrawn',
])

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_399828a84dcec7894f8160ae", `[text-open-world-player-character] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function ratio(current: number, maximum: number): number {
  if (maximum === 0) return 0
  return Math.min(1, Math.max(0, current / maximum))
}

function displayNumber(value: number, percentage: boolean): string {
  if (!percentage) return String(value)
  return `${Math.round(value * 10_000) / 100}%`
}

/**
 * Disclosure-safe character-screen projection. Runtime facts come only from
 * the validated Session Projection; labels and definitions come only from its
 * frozen RuntimePackage. The returned DTO deliberately contains no content
 * keys, source references, formulas, Conditions or Effects.
 */
export function projectTextOpenWorldPlayerCharacterV1(
  value: TextOpenWorldSessionProjectionV1 | unknown, locale?: LangCode
): TextOpenWorldPlayerCharacterProjectionV1 {
  const projection = parseTextOpenWorldSessionProjectionV1(value)
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const contexts = deriveTextOpenWorldContextsV1(projection)
  const state = projection.state
  const playerDefinition = modules.actors.player
  const attributeLabels = modules.progression.rules.attributes
  const equippedTitleByKey = new Map(modules.items.items.map(item => [item.key, item.title]))

  const attributes = ATTRIBUTE_SEMANTICS.map(semantic => {
    const growthByLevel = modules.progression.levels
      .filter(level => level.level > playerDefinition.build.initialLevel && level.level <= state.player.level)
      .map(level => ({ level: level.level, value: level.attributeGrowth[semantic] }))
    return {
      semantic,
      label: attributeLabels[semantic].label,
      value: state.player.attributes[semantic],
      initialValue: playerDefinition.build.attributes[semantic],
      levelGrowth: growthByLevel.reduce((sum, entry) => sum + entry.value, 0),
      growthByLevel,
    }
  })
  const attributeLabelBySemantic = new Map(attributes.map(attribute => [
    attribute.semantic,
    attribute.label,
  ]))

  const derivedStats = DERIVED_STAT_SEMANTICS.map(semantic => {
    const breakdown = contexts.playerStats.breakdown[semantic]
    const percentage = semantic === 'criticalChance'
    return {
      semantic,
      label: DERIVED_STAT_LABELS(locale)[semantic],
      value: breakdown.value,
      displayValue: displayNumber(breakdown.value, percentage),
      sources: breakdown.components.map(component => {
        let label: string
        if (component.sourceKind === 'base') {
          label = BASE_SOURCE_LABELS(locale)[semantic] ?? sfPlayerText(locale,"/source_a2c1f440059ccb352be3ef39",'基础值')
        } else if (component.sourceKind === 'level') {
          label = ((sfViewP0)=>sfPlayerText(locale,"/source_cb4042c49915d71f2a45c7af",`等级加成（Lv.${sfViewP0}）`,{p0:sfViewP0}))(`${(state.player.level)}`)
        } else if (component.sourceKind === 'attribute') {
          label = attributeLabelBySemantic.get(component.sourceKey as TextOpenWorldPlayerAttributeSemanticV1)
            ?? fail(new SfProjectCopyText("/source_b6bcd5299673526f3831f7a8",'派生数值引用未知属性'))
        } else {
          label = equippedTitleByKey.get(component.sourceKey) ?? fail(new SfProjectCopyText("/source_aaa734e76a7a9baa098de1df",'派生数值引用未知装备'))
        }
        return {
          kind: component.sourceKind,
          label,
          value: component.value,
          displayValue: displayNumber(component.value, percentage),
        }
      }),
    }
  })

  const visibleQuestTitleByDefinitionKey = new Map<string, string>()
  Object.values(state.quests.instancesByKey).forEach(instance => {
    if (!KNOWN_QUEST_STATUSES.has(instance.status) || instance.offeredAtWorldMinute == null) return
    const definition = modules.quests.quests.find(quest => quest.key === instance.definitionKey)
      ?? fail(new SfProjectCopyText("/source_4c997c5a333d41598426b79b",'已揭示任务实例引用未知定义'))
    const variantKey = definition.type === 'template' && instance.sourceKind === 'director'
      ? state.director.history.find(entry => entry.questInstanceKey === instance.instanceKey)?.variantTextKey ?? null
      : null
    const variant = variantKey == null
      ? null
      : modules.presentation.taskTextVariants.find(candidate => candidate.key === variantKey) ?? null
    visibleQuestTitleByDefinitionKey.set(definition.key, variant?.title ?? definition.title)
  })

  const conditionResults = contexts.action.conditionResults
  const skillCatalog = createTextOpenWorldSkillCatalogV1(projection.runtimePackage)
  const cooldownRemainingTurnsBySkillKey = contexts.action.combatSkillCooldownRemainingTurnsBySkillKey
  const skillProjections = skillCatalog.project({
    learnedSkillKeys: state.player.learnedSkillKeys,
    skillResource: state.player.skillResource,
    cooldownRemainingTurnsBySkillKey,
    conditionResults: Object.fromEntries(
      Object.entries(conditionResults).map(([conditionKey, result]) => [conditionKey, result.satisfied]),
    ),
  })
  const skills = skillProjections.map(skillProjection => {
    const skill = skillProjection.skill
    const publicConditionReasons = skillProjection.learned && skill.activation === 'active'
      ? skillProjection.unsatisfiedConditionKeys.map(conditionKey => (
          conditionResults[conditionKey]?.publicReason ?? sfPlayerText(locale,"/source_cc24419a50521ab562d6c223",'当前条件不满足。')
        ))
      : []
    const unavailableReasons = !skillProjection.learned
      ? [sfPlayerText(locale,"/source_c3b8ce6ec50b6cc1f810ea1f",'尚未学会')]
      : skill.activation === 'passive'
        ? []
        : [
            ...skillProjection.unavailableReasons
              .filter(reason => reason !== 'condition-unsatisfied' && reason !== 'passive' && reason !== 'not-learned')
              .map(reason => reason === 'resource-insufficient'
                ? ((sfViewP0)=>sfPlayerText(locale,"/source_d19afabc77c5d2eb05ec79e8",`技能资源不足（需要 ${sfViewP0}）`,{p0:sfViewP0}))(`${(skill.resourceCost)}`)
                : ((sfViewP0)=>sfPlayerText(locale,"/source_d78a6ca0e835b9f2031a543f",`冷却中（剩余 ${sfViewP0} 回合）`,{p0:sfViewP0}))(`${(skillProjection.cooldownRemainingTurns)}`)),
            ...publicConditionReasons,
          ]
    const acquisition = skill.unlockSources.map(source => {
      if (source.kind === 'initial') {
        return {
          kind: source.kind,
          label: sfPlayerText(locale,"/source_b692f0b0802892ef9365650d",'初始可掌握'),
          level: null,
          questTitle: null,
          discovered: true,
        }
      }
      if (source.kind === 'level') {
        return {
          kind: source.kind,
          label: ((sfViewP0)=>sfPlayerText(locale,"/source_447066b3759e604ec5de0528",`达到 ${sfViewP0} 级可解锁`,{p0:sfViewP0}))(`${(source.level)}`),
          level: source.level,
          questTitle: null,
          discovered: true,
        }
      }
      const questTitle = visibleQuestTitleByDefinitionKey.get(source.questKey!) ?? null
      return {
        kind: source.kind,
        label: questTitle
          ? ((sfViewP0)=>sfPlayerText(locale,"/source_ed3630cef55d5e3ac25c99c2",`可能通过任务奖励获得：${sfViewP0}`,{p0:sfViewP0}))(`${(questTitle)}`)
          : sfPlayerText(locale,"/source_2be8c418c548a63898c31afd",'尚未发现的任务奖励'),
        level: null,
        questTitle,
        discovered: questTitle != null,
      }
    })
    const activationLabel = skill.activation === 'active' ? sfPlayerText(locale,"/source_edb7b4b3a9e3905cce38cdb2",'主动技能') : sfPlayerText(locale,"/source_e353d08f0a58de174951286a",'被动技能')
    const availabilityLabel = !skillProjection.learned
      ? sfPlayerText(locale,"/source_c3b8ce6ec50b6cc1f810ea1f",'尚未学会')
      : skill.activation === 'passive'
        ? sfPlayerText(locale,"/source_69452a955ea64cc364d0be1f",'已掌握的被动技能')
        : skillProjection.available
          ? sfPlayerText(locale,"/source_1216a94ad71c9a524d05ee52",'技能条件就绪')
          : sfPlayerText(locale,"/source_f8cb410eb8938934afb648cb",'技能条件受限')
    return {
      title: skill.title,
      description: skill.description,
      tags: [...skill.tags],
      learned: skillProjection.learned,
      activation: skill.activation,
      stateLabel: skillProjection.learned ? sfPlayerText(locale,"/source_8d834bbc0b7359de6c4c038c",'已学会') : sfPlayerText(locale,"/source_308d62ba2360e3484962e916",'未解锁'),
      activationLabel,
      kindLabel: skill.kind === 'attack' ? sfPlayerText(locale,"/source_8226ca02ff365b0793dc16f8",'攻击') : skill.kind === 'status' ? sfPlayerText(locale,"/source_e0a17c9963046f3ca48d2f61",'状态') : skill.kind === 'resource' ? sfPlayerText(locale,"/source_daa6d02a55bc3de909f27179",'资源') : sfPlayerText(locale,"/source_ac8d89b53fd73a34e0791098",'恢复'),
      targetLabel: skill.target === 'self' ? sfPlayerText(locale,"/source_8e8021bc1026928c1f561983",'自身') : skill.target === 'single-enemy' ? sfPlayerText(locale,"/source_71b0ffac4fb6b90d76371df5",'单个敌人') : sfPlayerText(locale,"/source_0ee4d15be8bcd724623a4ac5",'所有敌人'),
      scalingAttributeLabel: skill.scalingAttribute == null
        ? null
        : attributeLabelBySemantic.get(skill.scalingAttribute) ?? fail(new SfProjectCopyText("/source_0d85497013730218f8fa6b68",'技能引用未知成长属性')),
      resourceCost: skill.resourceCost,
      cooldownTurns: skill.cooldownTurns,
      cooldownRemainingTurns: skillProjection.learned && skill.activation === 'active'
        ? skillProjection.cooldownRemainingTurns
        : 0,
      // This deliberately does not claim that a combat Action is currently
      // executable; scene/combat turn legality remains owned by ActionRegistry.
      skillConditionsReady: skillProjection.available,
      availabilityLabel,
      unavailableReasons: [...new Set(unavailableReasons)],
      acquisition,
    }
  }) satisfies TextOpenWorldPlayerSkillV1[]

  const statuses = skillCatalog.projectStatuses(state.player.statusKeys)
    .filter(item => item.active)
    .map(({ status }) => ({
      title: status.title,
      description: status.description,
      polarityLabel: status.polarity === 'beneficial' ? sfPlayerText(locale,"/source_fe588f9d5d491fdf0dd98e8f",'有益') : status.polarity === 'harmful' ? sfPlayerText(locale,"/source_75a6a1b72ba1f4183636b81a",'有害') : sfPlayerText(locale,"/source_574ce385b86dddcc4d2d007d",'中性'),
    })) satisfies TextOpenWorldPlayerStatusV1[]

  return {
    identity: {
      name: playerDefinition.identity.name,
      pronouns: playerDefinition.identity.pronouns,
      appearance: playerDefinition.identity.appearance,
      background: playerDefinition.identity.background,
      personality: playerDefinition.identity.personality,
      publicKnowledge: playerDefinition.identity.publicKnowledge,
      shortGoal: playerDefinition.identity.shortGoal,
      longGoal: playerDefinition.identity.longGoal,
    },
    progression: {
      initialLevel: playerDefinition.build.initialLevel,
      level: contexts.progression.level,
      maximumLevel: contexts.progression.maximumLevel,
      experience: contexts.progression.experience,
      experienceIntoLevel: contexts.progression.experienceIntoLevel,
      experienceForNextLevel: contexts.progression.experienceForNextLevel,
      progressRatio: contexts.progression.progressRatio,
      atMaximumLevel: contexts.progression.atMaximumLevel,
    },
    resources: {
      health: {
        label: sfPlayerText(locale,"/source_45bc77bc1c58d0449b9b35c5",'生命'),
        current: state.player.health,
        maximum: contexts.playerStats.maximumHealth,
        progressRatio: ratio(state.player.health, contexts.playerStats.maximumHealth),
      },
      skillResource: {
        label: sfPlayerText(locale,"/source_a9a673140eec8b10119ffc8f",'技能资源'),
        current: state.player.skillResource,
        maximum: contexts.playerStats.maximumSkillResource,
        progressRatio: ratio(state.player.skillResource, contexts.playerStats.maximumSkillResource),
      },
    },
    attributes,
    derivedStats,
    skills,
    statuses,
  }
}
