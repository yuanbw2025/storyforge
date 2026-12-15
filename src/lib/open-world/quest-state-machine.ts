import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  TextOpenWorldEffectStateV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldQuestInstanceV1,
  TextOpenWorldQuestStatusV1,
  TextOpenWorldQuestTransitionAuthorizationV1,
  TextOpenWorldQuestTransitionIntentV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'
import { synchronizeTextOpenWorldDirectorQuestMirrorsV1 } from './director'

const PLAYER_INTENTS = new Set<TextOpenWorldQuestTransitionIntentV1>(['accept', 'abandon'])

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_63aef60f0fc1296aa1f5ed77", `[text-open-world-quest-state] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

function intentFor(instance: TextOpenWorldQuestInstanceV1, toStatus: TextOpenWorldQuestStatusV1, stageKey: string | null): TextOpenWorldQuestTransitionIntentV1 {
  const fromStatus = instance.status
  if (fromStatus === 'locked' && toStatus === 'available') return 'unlock'
  if (fromStatus === 'available' && toStatus === 'revealed') return 'reveal'
  if (fromStatus === 'revealed' && toStatus === 'accepted') return 'accept'
  if (fromStatus === 'accepted' && toStatus === 'active') return 'activate'
  if (fromStatus === 'active' && toStatus === 'suspended') return 'suspend'
  if (fromStatus === 'suspended' && toStatus === 'active') return 'resume'
  if (fromStatus === 'active' && toStatus === 'active' && stageKey != null && stageKey !== instance.currentStageKey) return 'advance-stage'
  if (fromStatus === 'active' && toStatus === 'completed') return 'complete'
  if (fromStatus === 'active' && toStatus === 'failed') return 'fail'
  if (['revealed', 'accepted', 'active', 'suspended'].includes(fromStatus) && toStatus === 'abandoned') return 'abandon'
  if (['revealed', 'accepted', 'active', 'suspended', 'abandoned'].includes(fromStatus) && toStatus === 'expired') return 'expire'
  if (['available', 'revealed'].includes(fromStatus) && toStatus === 'withdrawn') return 'withdraw'
  if (fromStatus === 'abandoned' && toStatus === 'available') return 'reoffer'
  fail(((sfDetailP0,sfDetailP1)=>new SfProjectCopyText("/source_f93ecf3eab3d5bafe0a25a21",`不存在合法迁移:${sfDetailP0}->${sfDetailP1}`,{p0:sfDetailP0,p1:sfDetailP1}))(sfCopyParameter(fromStatus),sfCopyParameter(toStatus)))
}

function assertPolicy(
  modules: TextOpenWorldParsedModulesV1,
  definition: TextOpenWorldParsedModulesV1['quests']['quests'][number],
  instance: TextOpenWorldQuestInstanceV1,
  intent: TextOpenWorldQuestTransitionIntentV1,
  actorKind: 'player' | 'system',
  worldMinute: number,
  stageKey: string | null,
) {
  const expectedActor = PLAYER_INTENTS.has(intent) ? 'player' : 'system'
  if (actorKind !== expectedActor) fail(((sfDetailP02,sfDetailP12)=>new SfProjectCopyText("/source_24a1a305134479b7a3b4da8d",`${sfDetailP02}只能由${sfDetailP12}执行`,{p0:sfDetailP02,p1:sfDetailP12}))(sfCopyParameter(intent),sfCopyParameter(expectedActor)))
  if (definition.type === 'mainline' && ['fail', 'abandon', 'expire', 'withdraw', 'reoffer'].includes(intent)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_ed44f129bb2b3d26fb0ddc04",`主线不允许${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(intent)))
  if (definition.type === 'significant' && ['fail', 'abandon', 'expire', 'withdraw', 'reoffer'].includes(intent)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_78d0fba4c36e40d65bfb8ec5",`重要故事线不允许${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(intent)))
  if (definition.lifecyclePolicy === 'protected-wait' && ['fail', 'abandon', 'expire', 'withdraw', 'reoffer'].includes(intent)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_0168379eb036fda064ad938d",`protected-wait任务不允许${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(intent)))
  if (intent === 'reoffer' && (definition.type !== 'ordinary' || definition.lifecyclePolicy !== 'abandon-restart'
    || definition.timePolicy !== 'waits' || definition.instantiationPolicy !== 'session-start')) {
    fail(new SfProjectCopyText("/source_6c0744f9f6799bf667a458f2",'只有不限时、可重接的固定普通任务能够重新开放原实例'))
  }
  if (intent === 'expire') {
    if (definition.timePolicy !== 'timed' || instance.deadlineWorldMinute == null) fail(new SfProjectCopyText("/source_f84b081db0e647bdd8646a98",'非限时任务不能过期'))
    if (worldMinute < instance.deadlineWorldMinute) fail(new SfProjectCopyText("/source_67c88563d91d1bb79744251b",'任务尚未到期'))
  }
  const orderedStages = definition.stageKeys.map(stageKey => modules.quests.stages.find(stage => stage.key === stageKey)!)
    .sort((left, right) => left.order - right.order)
  const currentStage = instance.currentStageKey ? modules.quests.stages.find(stage => stage.key === instance.currentStageKey)! : null
  const requiredObjectivesComplete = (stage: TextOpenWorldParsedModulesV1['quests']['stages'][number]) => stage.objectiveKeys
    .map(objectiveKey => modules.quests.objectives.find(objective => objective.key === objectiveKey)!)
    .filter(objective => !objective.optional)
    .every(objective => instance.objectiveStatusByKey[objective.key] === 'completed')
  if (intent === 'activate') {
    if (stageKey == null || stageKey !== orderedStages[0]?.key) fail(new SfProjectCopyText("/source_3c18882e94b2a38d1073c436",'激活任务必须从第一个Stage开始'))
  } else if (intent === 'resume') {
    if (stageKey == null || stageKey !== instance.currentStageKey) fail(new SfProjectCopyText("/source_6699d9c6bf18a040dc478c80",'恢复任务必须保留暂停前Stage'))
  } else if (intent === 'advance-stage') {
    const currentIndex = orderedStages.findIndex(stage => stage.key === instance.currentStageKey)
    if (!currentStage || !requiredObjectivesComplete(currentStage) || currentIndex < 0 || stageKey !== orderedStages[currentIndex + 1]?.key) fail(new SfProjectCopyText("/source_0401b711d72b4e68e8902882",'只能在必需目标完成后推进到相邻Stage'))
  } else if (intent === 'complete') {
    if (!currentStage || currentStage.key !== orderedStages[orderedStages.length - 1]?.key || !requiredObjectivesComplete(currentStage)) fail(new SfProjectCopyText("/source_e0531a86187a43a8db4e0737",'只能在最终Stage必需目标完成后完成任务'))
    if (stageKey !== instance.currentStageKey) fail(new SfProjectCopyText("/source_236ef7a58d987942075c180b",'complete必须保留当前Stage引用'))
  } else if (['suspend', 'complete', 'fail', 'abandon', 'expire'].includes(intent)) {
    if (stageKey !== instance.currentStageKey) fail(((sfDetailP06)=>new SfProjectCopyText("/source_97c92a85df6957105d583755",`${sfDetailP06}必须保留当前Stage引用`,{p0:sfDetailP06}))(sfCopyParameter(intent)))
  } else if (stageKey != null) fail(((sfDetailP07)=>new SfProjectCopyText("/source_d9dba0786dcaadf94d7d0bdf",`${sfDetailP07}不能提前写入Stage`,{p0:sfDetailP07}))(sfCopyParameter(intent)))
}

function applyStep(
  modules: TextOpenWorldParsedModulesV1,
  definition: TextOpenWorldParsedModulesV1['quests']['quests'][number],
  state: TextOpenWorldEffectStateV1,
  instance: TextOpenWorldQuestInstanceV1,
  step: TextOpenWorldQuestTransitionAuthorizationV1['transitions'][number],
  worldMinute: number,
): { trackingCleared: boolean; directorMirrorsUpdated: boolean } {
  if (instance.status !== step.fromStatus) fail(((sfDetailP08,sfDetailP13)=>new SfProjectCopyText("/source_4ea0d06d83fa4998af0f4825",`迁移基线状态漂移:${sfDetailP08}!=${sfDetailP13}`,{p0:sfDetailP08,p1:sfDetailP13}))(sfCopyParameter(instance.status),sfCopyParameter(step.fromStatus)))
  const intent = intentFor(instance, step.toStatus, step.stageKey)
  if (intent !== step.intent) fail(((sfDetailP09)=>new SfProjectCopyText("/source_8d1fed94729a4acc931abdbf",`迁移意图与状态边不一致:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(step.intent)))
  assertPolicy(modules, definition, instance, intent, step.actorKind, worldMinute, step.stageKey)
  if (intent === 'reoffer') {
    instance.currentStageKey = null
    Object.keys(instance.objectiveStatusByKey).forEach(key => { instance.objectiveStatusByKey[key] = 'inactive' })
    instance.offeredAtWorldMinute = null
    instance.acceptedAtWorldMinute = null
    instance.deadlineWorldMinute = null
    instance.terminalAtWorldMinute = null
    instance.rewardClaimKey = null
    instance.resultTag = null
  }
  if (intent === 'reveal') {
    instance.offeredAtWorldMinute = worldMinute
    instance.deadlineWorldMinute = definition.timePolicy === 'timed' ? worldMinute + definition.expirationMinutes! : null
  }
  if (intent === 'accept') instance.acceptedAtWorldMinute = worldMinute
  if (intent === 'activate' || intent === 'advance-stage') {
    if (intent === 'advance-stage') {
      Object.keys(instance.objectiveStatusByKey).forEach(objectiveKey => {
        const objective = modules.quests.objectives.find(candidate => candidate.key === objectiveKey)!
        if (objective.stageKey === instance.currentStageKey && instance.objectiveStatusByKey[objectiveKey] === 'active') instance.objectiveStatusByKey[objectiveKey] = 'failed'
      })
    }
    instance.currentStageKey = step.stageKey
    const stage = modules.quests.stages.find(candidate => candidate.key === step.stageKey)!
    stage.objectiveKeys.forEach(objectiveKey => { instance.objectiveStatusByKey[objectiveKey] = 'active' })
  }
  if (intent === 'resume') instance.currentStageKey = step.stageKey
  if (['complete', 'fail', 'abandon', 'expire'].includes(intent)) {
    Object.keys(instance.objectiveStatusByKey).forEach(objectiveKey => {
      if (instance.objectiveStatusByKey[objectiveKey] === 'active') instance.objectiveStatusByKey[objectiveKey] = 'failed'
    })
  }
  let trackingCleared = false
  if (['complete', 'fail', 'abandon', 'expire', 'withdraw'].includes(intent)) {
    instance.terminalAtWorldMinute = worldMinute
    if (modules.actions.version >= 16) {
      trackingCleared = state.quests.tracking.primaryInstanceKey === instance.instanceKey
        || state.quests.tracking.pinnedInstanceKeys.includes(instance.instanceKey)
      if (state.quests.tracking.primaryInstanceKey === instance.instanceKey) state.quests.tracking.primaryInstanceKey = null
      state.quests.tracking.pinnedInstanceKeys = state.quests.tracking.pinnedInstanceKeys
        .filter(instanceKey => instanceKey !== instance.instanceKey)
    }
  }
  instance.status = step.toStatus
  const directorMirrorsUpdated = modules.actions.version >= 16
    ? synchronizeTextOpenWorldDirectorQuestMirrorsV1(modules, state)
    : false
  return { trackingCleared, directorMirrorsUpdated }
}

export interface TextOpenWorldQuestTransitionCatalogV1 {
  prepare(input: {
    instanceKey: string
    state: TextOpenWorldEffectStateV1
    transitions: Array<{ toStatus: TextOpenWorldQuestStatusV1; stageKey: string | null }>
  }): TextOpenWorldQuestTransitionAuthorizationV1
  apply(input: {
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldQuestTransitionAuthorizationV1
  }): Array<{
    before: TextOpenWorldQuestInstanceV1
    after: TextOpenWorldQuestInstanceV1
    trackingCleared: boolean
    directorMirrorsUpdated: boolean
  }>
  assertAuthorization(input: {
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldQuestTransitionAuthorizationV1
  }): void
}

export function createTextOpenWorldQuestTransitionCatalogV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
): TextOpenWorldQuestTransitionCatalogV1 {
  const modules = parseTextOpenWorldModulesV1(value)
  const clone = <T>(item: T): T => structuredClone(item)
  const applyAuthorization = (input: {
    state: TextOpenWorldEffectStateV1
    authorization: TextOpenWorldQuestTransitionAuthorizationV1
  }) => {
    const { authorization, state } = input
    if (!Array.isArray(authorization.transitions) || authorization.transitions.length < 1 || authorization.transitions.length > 8) fail(new SfProjectCopyText("/source_e5e8e699b5ca541d3704a922",'任务迁移授权必须包含1到8步'))
    if (state.time.worldMinute !== authorization.worldMinute) fail(new SfProjectCopyText("/source_fd36946f2ea521cfed0696c2",'任务迁移世界时间基线已变化'))
    const instance = state.quests.instancesByKey[authorization.instanceKey] ?? fail(((sfDetailP010)=>new SfProjectCopyText("/source_47a1f09eeeeb19362e2a543e",`任务实例不存在:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(authorization.instanceKey)))
    if (instance.definitionKey !== authorization.definitionKey) fail(new SfProjectCopyText("/source_f03fe58c87a321f9aa5bb135",'任务迁移定义引用漂移'))
    const definition = modules.quests.quests.find(candidate => candidate.key === instance.definitionKey) ?? fail(new SfProjectCopyText("/source_a645a506550824f265c33045",'任务定义不存在'))
    const changes: Array<{
      before: TextOpenWorldQuestInstanceV1
      after: TextOpenWorldQuestInstanceV1
      trackingCleared: boolean
      directorMirrorsUpdated: boolean
    }> = []
    authorization.transitions.forEach(step => {
      const before = clone(instance)
      const derivedChanges = applyStep(modules, definition, state, instance, step, authorization.worldMinute)
      changes.push({ before, after: clone(instance), ...derivedChanges })
    })
    return changes
  }
  const prepare: TextOpenWorldQuestTransitionCatalogV1['prepare'] = input => {
    const instance = input.state.quests.instancesByKey[input.instanceKey] ?? fail(((sfDetailP011)=>new SfProjectCopyText("/source_47a1f09eeeeb19362e2a543e",`任务实例不存在:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(input.instanceKey)))
    if (!Array.isArray(input.transitions) || input.transitions.length < 1 || input.transitions.length > 8) fail(new SfProjectCopyText("/source_90f0baa30a64e4c291b564ef",'任务迁移序列必须包含1到8步'))
    const simulatedState = clone(input.state)
    const transitions: TextOpenWorldQuestTransitionAuthorizationV1['transitions'] = []
    for (const request of input.transitions) {
      const current = simulatedState.quests.instancesByKey[input.instanceKey]
      const intent = intentFor(current, request.toStatus, request.stageKey)
      const step = {
        intent,
        actorKind: (PLAYER_INTENTS.has(intent) ? 'player' : 'system') as 'player' | 'system',
        fromStatus: current.status,
        toStatus: request.toStatus,
        stageKey: request.stageKey,
      }
      const authorization: TextOpenWorldQuestTransitionAuthorizationV1 = {
        kind: 'quest-transition', instanceKey: input.instanceKey, definitionKey: instance.definitionKey,
        worldMinute: input.state.time.worldMinute, transitions: [step],
      }
      applyAuthorization({ state: simulatedState, authorization })
      transitions.push(step)
    }
    return {
      kind: 'quest-transition', instanceKey: input.instanceKey, definitionKey: instance.definitionKey,
      worldMinute: input.state.time.worldMinute, transitions,
    }
  }
  return {
    prepare,
    apply: input => applyAuthorization({ state: input.state, authorization: clone(input.authorization) }),
    assertAuthorization: input => {
      const requests = input.authorization.transitions.map(step => ({ toStatus: step.toStatus, stageKey: step.stageKey }))
      const expected = prepare({ instanceKey: input.authorization.instanceKey, state: clone(input.state), transitions: requests })
      if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(input.authorization)) fail(new SfProjectCopyText("/source_b192bd34b9c5cd086e5c3e09",'任务迁移授权与权威状态不一致'))
    },
  }
}
