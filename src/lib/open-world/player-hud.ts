import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldObjectiveStatusV1,
  TextOpenWorldQuestDeadlineProjectionV1,
  TextOpenWorldQuestInstanceV1,
  TextOpenWorldQuestStatusV1,
  TextOpenWorldSessionProjectionV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'
import { projectTextOpenWorldQuestDeadlineV1 } from './quest-history'
import { parseTextOpenWorldSessionProjectionV1 } from './session-projection'
import { projectTextOpenWorldClockWeatherV1 } from './weather'

type TextOpenWorldHudTrackableQuestStatusV1 = Extract<
  TextOpenWorldQuestStatusV1,
  'revealed' | 'accepted' | 'active' | 'suspended'
>

const HUD_TRACKABLE_QUEST_STATUSES = new Set<TextOpenWorldQuestStatusV1>([
  'revealed',
  'accepted',
  'active',
  'suspended',
])

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_f78571ea80f85459520451af", `[text-open-world-player-hud] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function isHudTrackableQuestStatus(value: TextOpenWorldQuestStatusV1): value is TextOpenWorldHudTrackableQuestStatusV1 {
  return HUD_TRACKABLE_QUEST_STATUSES.has(value)
}

export interface TextOpenWorldPlayerHudQuestV1 {
  instanceKey: string
  definitionKey: string
  type: 'mainline' | 'significant' | 'ordinary' | 'template'
  title: string
  status: TextOpenWorldHudTrackableQuestStatusV1
  currentStage: { key: string; title: string } | null
  nextRequiredObjective: {
    key: string
    title: string
    status: TextOpenWorldObjectiveStatusV1
  } | null
  deadline: TextOpenWorldQuestDeadlineProjectionV1
}

export interface TextOpenWorldPlayerHudProjectionV1 {
  player: {
    level: number
    health: number
    maximumHealth: number
    skillResource: number
    maximumSkillResource: number
  }
  location: {
    key: string
    title: string
    regionKey: string
    regionTitle: string
  }
  clockWeather: {
    worldMinute: number
    day: number
    timePeriodKey: string
    timePeriodLabel: string
    weatherKey: string
    weatherLabel: string
    weatherDescription: string
  }
  /** The explicit Session primary only. A pinned quest never substitutes for it. */
  primaryQuest: TextOpenWorldPlayerHudQuestV1 | null
  /** At most three explicit, still-trackable Session pins, in their stored order. */
  pinnedQuests: TextOpenWorldPlayerHudQuestV1[]
}

function projectQuest(
  instance: TextOpenWorldQuestInstanceV1,
  modules: ReturnType<typeof parseTextOpenWorldModulesV1>,
  worldMinute: number,
  locale?: LangCode,
): TextOpenWorldPlayerHudQuestV1 | null {
  if (!isHudTrackableQuestStatus(instance.status)) return null
  const definition = modules.quests.quests.find(candidate => candidate.key === instance.definitionKey)
    ?? fail(((sfDetailP0)=>new SfProjectCopyText("/source_33bd3ac7da031a5a66fa8265",`任务实例引用未知定义:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(instance.definitionKey)))
  const currentStage = instance.currentStageKey == null
    ? null
    : modules.quests.stages.find(candidate => candidate.key === instance.currentStageKey)
      ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_e477ada0442e7aa3d30588b8",`任务实例引用未知阶段:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(instance.currentStageKey)))
  const nextRequiredObjective = currentStage?.objectiveKeys
    .map(objectiveKey => modules.quests.objectives.find(candidate => candidate.key === objectiveKey)
      ?? fail(((sfDetailP03)=>new SfProjectCopyText("/source_cec51cff22d657c72a82340e",`任务阶段引用未知目标:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(objectiveKey))))
    .find(objective => !objective.optional && instance.objectiveStatusByKey[objective.key] !== 'completed')
    ?? null
  return {
    instanceKey: instance.instanceKey,
    definitionKey: definition.key,
    type: definition.type,
    title: definition.title,
    status: instance.status,
    currentStage: currentStage ? { key: currentStage.key, title: currentStage.title } : null,
    nextRequiredObjective: nextRequiredObjective
      ? {
          key: nextRequiredObjective.key,
          title: nextRequiredObjective.title,
          status: instance.objectiveStatusByKey[nextRequiredObjective.key],
        }
      : null,
    deadline: projectTextOpenWorldQuestDeadlineV1(instance, worldMinute, locale),
  }
}

/**
 * Deterministic, read-only HUD projection. Gameplay facts remain owned by the
 * validated Session Projection and all display labels come from its frozen
 * RuntimePackage.
 */
export function projectTextOpenWorldPlayerHudV1(
  value: TextOpenWorldSessionProjectionV1 | unknown,
  locale?: LangCode,
): TextOpenWorldPlayerHudProjectionV1 {
  const projection = parseTextOpenWorldSessionProjectionV1(value)
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const state = projection.state
  const clockWeather = projectTextOpenWorldClockWeatherV1({
    runtimePackage: projection.runtimePackage,
    state,
    parsedModules: modules,
  })
  const location = modules.world.locations.find(candidate => candidate.key === state.map.currentLocationKey)
    ?? fail(((sfDetailP04)=>new SfProjectCopyText("/source_40e4d9e7f3b16842b4a76a2f",`当前位置不存在于冻结世界:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(state.map.currentLocationKey)))
  const region = modules.world.regions.find(candidate => candidate.key === location.regionKey)
    ?? fail(((sfDetailP05)=>new SfProjectCopyText("/source_dc5af2108a01b0c9d96a3df4",`当前位置引用未知地区:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(location.regionKey)))
  const instanceFor = (instanceKey: string | null) => instanceKey == null
    ? null
    : state.quests.instancesByKey[instanceKey] ?? fail(((sfDetailP06)=>new SfProjectCopyText("/source_b03cb9399720f59a460ec0f2",`任务追踪引用未知实例:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(instanceKey)))
  const primaryInstance = instanceFor(state.quests.tracking.primaryInstanceKey)
  const primaryQuest = primaryInstance ? projectQuest(primaryInstance, modules, state.time.worldMinute, locale) : null
  const pinnedQuests = state.quests.tracking.pinnedInstanceKeys
    .map(instanceKey => projectQuest(instanceFor(instanceKey)!, modules, state.time.worldMinute, locale))
    .filter((quest): quest is TextOpenWorldPlayerHudQuestV1 => quest != null)
    .slice(0, 3)

  return {
    player: {
      level: state.player.level,
      health: state.player.health,
      maximumHealth: state.player.maximumHealth,
      skillResource: state.player.skillResource,
      maximumSkillResource: state.player.maximumSkillResource,
    },
    location: {
      key: location.key,
      title: location.title,
      regionKey: region.key,
      regionTitle: region.title,
    },
    clockWeather: {
      worldMinute: state.time.worldMinute,
      day: clockWeather.day,
      timePeriodKey: clockWeather.timePeriodKey,
      timePeriodLabel: clockWeather.timePeriodLabel,
      weatherKey: clockWeather.weatherKey,
      weatherLabel: clockWeather.weatherLabel,
      weatherDescription: clockWeather.weatherDescription,
    },
    primaryQuest,
    pinnedQuests,
  }
}
