import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  TextOpenWorldEffectStateV1,
  TextOpenWorldObjectiveAuthorizationV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_6c26067a5e66ad2aeb2cac24", `[text-open-world-objective-state] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

export interface TextOpenWorldObjectiveCatalogV1 {
  prepare(input: {
    instanceKey: string
    objectiveKey: string
    state: TextOpenWorldEffectStateV1
  }): TextOpenWorldObjectiveAuthorizationV1
  apply(input: {
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldObjectiveAuthorizationV1
  }): { before: 'active'; after: 'completed' }
  assertAuthorization(input: {
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldObjectiveAuthorizationV1
  }): void
}

export function createTextOpenWorldObjectiveCatalogV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
): TextOpenWorldObjectiveCatalogV1 {
  const modules = parseTextOpenWorldModulesV1(value)
  const prepare: TextOpenWorldObjectiveCatalogV1['prepare'] = input => {
    const instance = input.state.quests.instancesByKey[input.instanceKey] ?? fail(((sfDetailP0)=>new SfProjectCopyText("/source_47a1f09eeeeb19362e2a543e",`任务实例不存在:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(input.instanceKey)))
    const objective = modules.quests.objectives.find(candidate => candidate.key === input.objectiveKey)
      ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_c33b6c6810cbff53b0222f33",`Objective不存在:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(input.objectiveKey)))
    const stage = modules.quests.stages.find(candidate => candidate.key === objective.stageKey)!
    if (stage.questKey !== instance.definitionKey) fail(new SfProjectCopyText("/source_15b5fa28bbc3d197a6b1dd5a",'Objective不属于目标任务实例'))
    if (instance.status !== 'active' || instance.currentStageKey !== stage.key) fail(new SfProjectCopyText("/source_3e13af1b618fd7eff7c625be",'Objective不属于当前active Stage'))
    if (instance.objectiveStatusByKey[objective.key] !== 'active') fail(new SfProjectCopyText("/source_1a9955a91a1e680537938d78",'Objective当前不可完成'))
    return {
      kind: 'quest-objective', instanceKey: instance.instanceKey, definitionKey: instance.definitionKey,
      stageKey: stage.key, objectiveKey: objective.key, worldMinute: input.state.time.worldMinute,
      fromStatus: 'active', toStatus: 'completed',
    }
  }
  const apply: TextOpenWorldObjectiveCatalogV1['apply'] = input => {
    if (input.state.time.worldMinute !== input.authorization.worldMinute) fail(new SfProjectCopyText("/source_8069c1bcf171f9985cedc3fb",'Objective世界时间基线已变化'))
    const expected = prepare({
      instanceKey: input.authorization.instanceKey,
      objectiveKey: input.authorization.objectiveKey,
      state: input.state,
    })
    if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(input.authorization)) fail(new SfProjectCopyText("/source_ff6919f57f5a79e8c97910b9",'Objective授权与权威状态不一致'))
    input.state.quests.instancesByKey[input.authorization.instanceKey].objectiveStatusByKey[input.authorization.objectiveKey] = 'completed'
    return { before: 'active', after: 'completed' }
  }
  return {
    prepare,
    apply,
    assertAuthorization: input => {
      const expected = prepare({
        instanceKey: input.authorization.instanceKey,
        objectiveKey: input.authorization.objectiveKey,
        state: input.state,
      })
      if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(input.authorization)) fail(new SfProjectCopyText("/source_ff6919f57f5a79e8c97910b9",'Objective授权与权威状态不一致'))
    },
  }
}
