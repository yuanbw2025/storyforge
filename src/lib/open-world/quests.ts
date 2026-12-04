import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldEffectStateV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldQuestInstanceV1,
  TextOpenWorldQuestStatusV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'
import { parseTextOpenWorldRuntimePackageV1 } from './runtime-package'

const STABLE_KEY = /^[a-z][a-z0-9._:-]{0,199}$/
const QUEST_DEFINITION_KEY = /^[a-z][a-z0-9._:-]{0,79}$/
const INSTANCE_SOURCE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_24ad9ea19f3184b114bb10cc", `[text-open-world-quest] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function stableKey(value: string, label: string | SfProjectCopyFragment, pattern = STABLE_KEY): string {
  if (!pattern.test(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP0}无效`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value
}

/**
 * Encodes both definition and source with explicit lengths. This keeps IDs
 * deterministic without allowing delimiter ambiguity or mutable display text.
 */
export function createTextOpenWorldQuestInstanceKeyV1(input: {
  definitionKey: string
  sourceKind: 'release' | 'director'
  sourceInstanceKey: string
}): string {
  const definitionKey = stableKey(input.definitionKey, 'definitionKey', QUEST_DEFINITION_KEY)
  const sourceInstanceKey = stableKey(input.sourceInstanceKey, 'sourceInstanceKey', INSTANCE_SOURCE_KEY)
  if (input.sourceKind !== 'release' && input.sourceKind !== 'director') fail(new SfProjectCopyText("/source_375286e9ccde5d2305cb03b7",'sourceKind无效'))
  return stableKey(`quest-instance.${definitionKey.length}.${definitionKey}.${input.sourceKind}.${sourceInstanceKey.length}.${sourceInstanceKey}`, 'instanceKey')
}

export function createInitialTextOpenWorldQuestInstancesV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
): Record<string, TextOpenWorldQuestInstanceV1> {
  const runtimePackage = parseTextOpenWorldRuntimePackageV1(value)
  const modules = parseTextOpenWorldModulesV1(runtimePackage)
  const worldMinute = modules['time-weather'].initialWorldMinute
  const sourceContentHash = runtimePackage.modules.quests.contentHash
  return Object.fromEntries(modules.quests.quests
    .filter(definition => definition.instantiationPolicy === 'session-start')
    .map(definition => {
      const instanceKey = createTextOpenWorldQuestInstanceKeyV1({
        definitionKey: definition.key, sourceKind: 'release', sourceInstanceKey: 'session-start',
      })
      const instance: TextOpenWorldQuestInstanceV1 = {
        instanceKey,
        definitionKey: definition.key,
        sourceKind: 'release',
        sourceInstanceKey: 'session-start',
        sourceContentHash,
        status: definition.initialStatus,
        currentStageKey: null,
        objectiveStatusByKey: Object.fromEntries(definition.stageKeys.flatMap(stageKey => {
          const stage = modules.quests.stages.find(candidate => candidate.key === stageKey)!
          return stage.objectiveKeys.map(objectiveKey => [objectiveKey, 'inactive' as const])
        })),
        createdAtWorldMinute: worldMinute,
        offeredAtWorldMinute: definition.initialStatus === 'revealed' ? worldMinute : null,
        acceptedAtWorldMinute: null,
        deadlineWorldMinute: definition.initialStatus === 'revealed' && definition.timePolicy === 'timed'
          ? worldMinute + definition.expirationMinutes!
          : null,
        terminalAtWorldMinute: null,
        rewardClaimKey: null,
        resultTag: null,
      }
      return [instanceKey, instance]
    }))
}

export function createTextOpenWorldDirectorQuestInstanceV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
  input: { definitionKey: string; sourceInstanceKey: string; worldMinute: number },
): TextOpenWorldQuestInstanceV1 {
  const runtimePackage = parseTextOpenWorldRuntimePackageV1(value)
  const modules = parseTextOpenWorldModulesV1(runtimePackage)
  const definitionKey = stableKey(input.definitionKey, 'definitionKey', QUEST_DEFINITION_KEY)
  const definition = modules.quests.quests.find(candidate => candidate.key === definitionKey)
    ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_018a2079e23209c3c0610535",`任务定义不存在:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(definitionKey)))
  if (definition.type !== 'template' || definition.instantiationPolicy !== 'director') fail(((sfDetailP03)=>new SfProjectCopyText("/source_7fa2bfdce914b9bbcd0da57c",`Director只能实例化模板任务:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(definitionKey)))
  if (!Number.isSafeInteger(input.worldMinute) || input.worldMinute < 0) fail(new SfProjectCopyText("/source_1e16c7116b3200ba6a19c1f1",'worldMinute无效'))
  const sourceInstanceKey = stableKey(input.sourceInstanceKey, 'sourceInstanceKey', INSTANCE_SOURCE_KEY)
  const instanceKey = createTextOpenWorldQuestInstanceKeyV1({ definitionKey, sourceKind: 'director', sourceInstanceKey })
  return {
    instanceKey,
    definitionKey,
    sourceKind: 'director',
    sourceInstanceKey,
    sourceContentHash: runtimePackage.modules.quests.contentHash,
    status: 'revealed',
    currentStageKey: null,
    objectiveStatusByKey: Object.fromEntries(definition.stageKeys.flatMap(stageKey => {
      const stage = modules.quests.stages.find(candidate => candidate.key === stageKey)!
      return stage.objectiveKeys.map(objectiveKey => [objectiveKey, 'inactive' as const])
    })),
    createdAtWorldMinute: input.worldMinute,
    offeredAtWorldMinute: input.worldMinute,
    acceptedAtWorldMinute: null,
    deadlineWorldMinute: definition.timePolicy === 'timed' ? input.worldMinute + definition.expirationMinutes! : null,
    terminalAtWorldMinute: null,
    rewardClaimKey: null,
    resultTag: null,
  }
}

const STATUS_PRIORITY: Record<TextOpenWorldQuestStatusV1, number> = {
  active: 11, accepted: 10, revealed: 9, available: 8, suspended: 7,
  completed: 6, failed: 5, expired: 4, abandoned: 3, withdrawn: 2, locked: 1,
}

/**
 * Conditions authored against immutable definition keys consume an aggregate
 * read model. Runtime Actions and UI should use instance keys directly.
 */
export function deriveTextOpenWorldQuestConditionProjectionV1(
  modules: TextOpenWorldParsedModulesV1,
  quests: TextOpenWorldEffectStateV1['quests'],
): {
  statusByQuestKey: Record<string, TextOpenWorldQuestStatusV1>
  stageByQuestKey: Record<string, string>
  objectiveStatusByKey: Record<string, TextOpenWorldQuestInstanceV1['objectiveStatusByKey'][string]>
} {
  const grouped = new Map<string, TextOpenWorldQuestInstanceV1[]>()
  Object.values(quests.instancesByKey).forEach(instance => {
    const list = grouped.get(instance.definitionKey) ?? []
    list.push(instance)
    grouped.set(instance.definitionKey, list)
  })
  const statusByQuestKey: Record<string, TextOpenWorldQuestStatusV1> = {}
  const stageByQuestKey: Record<string, string> = {}
  const objectiveStatusByKey: Record<string, TextOpenWorldQuestInstanceV1['objectiveStatusByKey'][string]> = {}
  for (const definition of modules.quests.quests) {
    const selected = [...(grouped.get(definition.key) ?? [])].sort((left, right) =>
      STATUS_PRIORITY[right.status] - STATUS_PRIORITY[left.status]
      || right.createdAtWorldMinute - left.createdAtWorldMinute
      || right.instanceKey.localeCompare(left.instanceKey))[0]
    statusByQuestKey[definition.key] = selected?.status ?? 'locked'
    if (selected?.currentStageKey) stageByQuestKey[definition.key] = selected.currentStageKey
    if (selected) Object.assign(objectiveStatusByKey, selected.objectiveStatusByKey)
  }
  return { statusByQuestKey, stageByQuestKey, objectiveStatusByKey }
}

export function projectTextOpenWorldQuestInstancesV1(
  modules: TextOpenWorldParsedModulesV1,
  quests: TextOpenWorldEffectStateV1['quests'],
) {
  return Object.values(quests.instancesByKey).map(instance => ({
    instance,
    definition: modules.quests.quests.find(candidate => candidate.key === instance.definitionKey)
      ?? fail(((sfDetailP04)=>new SfProjectCopyText("/source_e09d2095d522d552d78be5b5",`任务实例引用的定义不存在:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(instance.definitionKey))),
  })).sort((left, right) => left.instance.createdAtWorldMinute - right.instance.createdAtWorldMinute
    || left.instance.instanceKey.localeCompare(right.instance.instanceKey))
}
