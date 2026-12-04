import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldParsedModulesV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'

type CombatModule = TextOpenWorldParsedModulesV1['combat']
type EnemyDefinition = CombatModule['enemies'][number]
type EncounterDefinition = CombatModule['encounters'][number]
type RewardDefinition = TextOpenWorldParsedModulesV1['items']['rewardContracts'][number]

const KEY = /^[a-z][a-z0-9._:-]{0,199}$/

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_78f8b63f88295bc870b472af", `[text-open-world-combat-definitions] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function stableKey(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !KEY.test(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP0}无效`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value
}

export type TextOpenWorldEncounterChallengeV1 = 'easy' | 'matched' | 'dangerous' | 'deadly'

export interface TextOpenWorldEncounterPreviewV1 {
  encounterKey: string
  title: string
  description: string
  locationKey: string
  questKeys: string[]
  recommendedLevel: number
  levelBand: { minimum: number; maximum: number }
  difficulty: 'standard'
  intensity: EncounterDefinition['intensity']
  relativeChallenge: TextOpenWorldEncounterChallengeV1
  enemyGroups: Array<{
    groupKey: string
    order: number
    count: number
    enemy: EnemyDefinition
  }>
  totalEnemyCount: number
  escapePolicy: EncounterDefinition['escapePolicy']
  defeatPolicy: EncounterDefinition['defeatPolicy']
  reward: RewardDefinition | null
  openingText: string
  victoryText: string
  defeatText: string
}

function relativeChallenge(encounter: EncounterDefinition, playerLevel: number): TextOpenWorldEncounterChallengeV1 {
  if (playerLevel >= encounter.levelBand.maximum + 2) return 'easy'
  if (playerLevel >= encounter.levelBand.minimum) return 'matched'
  if (playerLevel === encounter.levelBand.minimum - 1) return 'dangerous'
  return 'deadly'
}

/** Query-only catalog over the immutable Enemy/Encounter definitions in a ProductRelease. */
export function createTextOpenWorldCombatDefinitionCatalogV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
  parsedModules?: TextOpenWorldParsedModulesV1,
) {
  const modules = parsedModules ?? parseTextOpenWorldModulesV1(value)
  const enemyByKey = new Map(modules.combat.enemies.map(enemy => [enemy.key, enemy]))
  const encounterByKey = new Map(modules.combat.encounters.map(encounter => [encounter.key, encounter]))

  return {
    rules: () => structuredClone(modules.combat.rules),
    listDifficulties: () => structuredClone(modules.combat.difficultyProfiles),
    listStrategies: () => structuredClone(modules.combat.strategyProfiles),
    listEnemies: () => structuredClone(modules.combat.enemies),
    getEnemy: (enemyKey: string) => structuredClone(enemyByKey.get(stableKey(enemyKey, 'enemyKey')) ?? null),
    listEncounters: () => structuredClone(modules.combat.encounters),
    getEncounter: (encounterKey: string) => structuredClone(encounterByKey.get(stableKey(encounterKey, 'encounterKey')) ?? null),
  }
}

/**
 * Produces the player-facing pre-combat facts without starting or resolving a
 * battle. G2-23 will consume the same definitions to create the state machine.
 */
export function projectTextOpenWorldEncounterPreviewV1(input: {
  runtimePackage: TextOpenWorldRuntimePackageV1 | string | unknown
  encounterKey: string
  playerLevel: number
}): TextOpenWorldEncounterPreviewV1 {
  if (!Number.isInteger(input.playerLevel) || input.playerLevel < 1 || input.playerLevel > 20) fail(new SfProjectCopyText("/source_7780dc5de3e83b8f1f69649d",'playerLevel必须为1到20的整数'))
  const modules = parseTextOpenWorldModulesV1(input.runtimePackage)
  const encounterKey = stableKey(input.encounterKey, 'encounterKey')
  const encounter = modules.combat.encounters.find(item => item.key === encounterKey) ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_d94666fc9aa492a1b2b531d3",`Encounter不存在:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(encounterKey)))
  const enemyGroups = encounter.enemyGroups.map(group => ({
    groupKey: group.key,
    order: group.order,
    count: group.count,
    enemy: structuredClone(modules.combat.enemies.find(enemy => enemy.key === group.enemyKey)
      ?? fail(((sfDetailP03)=>new SfProjectCopyText("/source_d328a2a57b3aa24f90246431",`Enemy不存在:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(group.enemyKey)))),
  }))
  const reward = encounter.rewardContractKey == null
    ? null
    : modules.items.rewardContracts.find(item => item.key === encounter.rewardContractKey) ?? fail(((sfDetailP04)=>new SfProjectCopyText("/source_444d544696c3b6b71bd32eeb",`RewardContract不存在:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(encounter.rewardContractKey)))
  return {
    encounterKey: encounter.key,
    title: encounter.title,
    description: encounter.description,
    locationKey: encounter.locationKey,
    questKeys: structuredClone(encounter.questKeys),
    recommendedLevel: encounter.recommendedLevel,
    levelBand: structuredClone(encounter.levelBand),
    difficulty: encounter.difficultyProfileKey,
    intensity: encounter.intensity,
    relativeChallenge: relativeChallenge(encounter, input.playerLevel),
    enemyGroups,
    totalEnemyCount: enemyGroups.reduce((sum, group) => sum + group.count, 0),
    escapePolicy: structuredClone(encounter.escapePolicy),
    defeatPolicy: structuredClone(encounter.defeatPolicy),
    reward: reward == null ? null : structuredClone(reward),
    openingText: encounter.openingText,
    victoryText: encounter.victoryText,
    defeatText: encounter.defeatText,
  }
}
