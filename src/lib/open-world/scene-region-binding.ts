import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldMapInteractionCatalogV1,
  TextOpenWorldQuestSkeletonsV1,
  TextOpenWorldSceneScriptsV1,
} from '../types'

type Scene = TextOpenWorldSceneScriptsV1['scenes'][number]

/** Geography is owned by the frozen map. Early P9 objective demands copied
 * the first quest region even when an Action selected its second region.
 * Only that exact compiler defect is repairable; unrelated mismatches fail. */
export function resolveTextOpenWorldSceneRegionV1(input: {
  scene: Pick<Scene, 'key' | 'sourceKind' | 'questKey' | 'regionKey' | 'locationKey'>
  locations: Pick<TextOpenWorldMapInteractionCatalogV1['locations'][number], 'key' | 'regionKey'>[]
  quests: Pick<TextOpenWorldQuestSkeletonsV1['quests'][number], 'key' | 'regionKeys' | 'locationKeys'>[]
}): string {
  const { scene } = input
  const location = input.locations.find(item => item.key === scene.locationKey)
  if (!location) throw ((sfErrorP02) => new SfProjectCopyError("/source_1e9cdd51e358be6133bea0b1", `[text-open-world-scene-region] 场景地点不存在:${sfErrorP02}`, {p0: sfErrorP02}))(`${(scene.key)}`)
  if (scene.regionKey === location.regionKey) return location.regionKey
  const quest = input.quests.find(item => item.key === scene.questKey)
  if (scene.sourceKind !== 'quest-objective' || !quest
    || scene.regionKey !== quest.regionKeys[0]
    || !quest.regionKeys.includes(location.regionKey)
    || !quest.locationKeys.includes(location.key)) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_3d476c4677f254110db44c9e", `[text-open-world-scene-region] 场景地区不是可校正的跨地区任务投影:${sfErrorP0}`, {p0: sfErrorP0}))(`${(scene.key)}`)
  }
  return location.regionKey
}
