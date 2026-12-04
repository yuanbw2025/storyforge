import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { TextOpenWorldParsedModulesV1, TextOpenWorldProgressionStatusV1 } from '../types'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_f96599fbe748954608b634e0", `[text-open-world-progression] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

export function levelForTextOpenWorldExperienceV1(modules: TextOpenWorldParsedModulesV1, experience: number): number {
  if (!Number.isSafeInteger(experience) || experience < 0) fail(new SfProjectCopyText("/source_a2bd400ad426ab54dd7c7ac9",'experience必须是非负安全整数'))
  const lastLevel = modules.progression.levels[modules.progression.levels.length - 1] ?? fail(new SfProjectCopyText("/source_e9d4ed2e68655af61a61b423",'等级曲线为空'))
  const maximumThreshold = lastLevel.cumulativeExperience
  if (experience > maximumThreshold) fail(new SfProjectCopyText("/source_1ae10a32d114784f88ce379e",'experience超过最高等级阈值'))
  let result = 1
  for (const level of modules.progression.levels) {
    if (level.cumulativeExperience > experience) break
    result = level.level
  }
  return result
}

/** Read-only level progress projection shared by UI, context and reward rules. */
export function deriveTextOpenWorldProgressionStatusV1(
  modules: TextOpenWorldParsedModulesV1,
  experience: number,
): TextOpenWorldProgressionStatusV1 {
  const level = levelForTextOpenWorldExperienceV1(modules, experience)
  const maximumLevel = modules.progression.rules.maximumLevel
  const currentLevelThreshold = modules.progression.levels[level - 1].cumulativeExperience
  const nextLevelThreshold = level >= maximumLevel ? null : modules.progression.levels[level].cumulativeExperience
  const experienceIntoLevel = experience - currentLevelThreshold
  const experienceForNextLevel = nextLevelThreshold == null ? null : nextLevelThreshold - currentLevelThreshold
  return {
    level, maximumLevel, experience, currentLevelThreshold, nextLevelThreshold, experienceIntoLevel, experienceForNextLevel,
    progressRatio: experienceForNextLevel == null ? 1 : experienceIntoLevel / experienceForNextLevel,
    atMaximumLevel: level === maximumLevel,
  }
}
