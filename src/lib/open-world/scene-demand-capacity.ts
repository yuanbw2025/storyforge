import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/** Absolute fan-out bound for the existing 322-call bounded-repair profile:
 * one shared request and one explicit fragment repair remain reserved.
 * This ceiling grants no calls. P9 separately checks the frozen task budget,
 * so a standard 161-call Plan still supports at most 159 Scenes. */
export const TEXT_OPEN_WORLD_MAX_GOVERNED_SCENES_V1 = 320

export function assertTextOpenWorldSceneRequestBudgetV1(sceneCount: number, modelCalls: number): void {
  const requiredCallsWithRepair = sceneCount + 2
  if (requiredCallsWithRepair > modelCalls) {
    throw ((sfErrorP02, sfErrorP12) => new SfProjectCopyError("/source_199bf5450fff1a3c746f63fc", `[text-open-world-scene-capacity] P9 governed-v3硬隔离与一次片段修复需要${sfErrorP02}次模型调用，但Plan只预留${sfErrorP12}次`, {p0: sfErrorP02, p1: sfErrorP12}))(`${(requiredCallsWithRepair)}`, `${(modelCalls)}`)
  }
}

export interface TextOpenWorldSceneDemandCapacityInputV1 {
  quests: readonly unknown[]
  objectives: readonly unknown[]
  actors: readonly unknown[]
  interactions: readonly unknown[]
  randomEvents: readonly unknown[]
}

/**
 * P9 deterministically creates two endpoint Scenes for every Quest plus one
 * Scene for every Objective, runtime Actor, location Interaction and Director
 * event. Keep this formula upstream of prose generation so P8F cannot accept a
 * package that the governed per-Scene disclosure protocol is unable to run.
 */
export function countTextOpenWorldSceneDemandsV1(
  input: TextOpenWorldSceneDemandCapacityInputV1,
): number {
  return input.quests.length * 2
    + input.objectives.length
    + input.actors.length
    + input.interactions.length
    + input.randomEvents.length
}

export function assertTextOpenWorldSceneDemandCapacityV1(
  input: TextOpenWorldSceneDemandCapacityInputV1,
): number {
  const count = countTextOpenWorldSceneDemandsV1(input)
  if (count > TEXT_OPEN_WORLD_MAX_GOVERNED_SCENES_V1) {
    throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_f241e1eea69f1ec6eee06499", `[text-open-world-scene-capacity] governed-v3场景数超过硬上限:${sfErrorP0}/${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(count)}`, `${(TEXT_OPEN_WORLD_MAX_GOVERNED_SCENES_V1)}`)
  }
  return count
}
