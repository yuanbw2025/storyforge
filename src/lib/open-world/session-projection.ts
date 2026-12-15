import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  ProductRuntimeEvent,
  TextOpenWorldActionProjectionContextV1,
  TextOpenWorldConditionEvaluationContextV1,
  TextOpenWorldCombatTransitionIntentV1,
  TextOpenWorldDerivedContextsV1,
  TextOpenWorldDirectorProjectionV1,
  TextOpenWorldDirectorTriggerV1,
  TextOpenWorldEffectDefinitionV1,
  TextOpenWorldEffectStateV1,
  TextOpenWorldLongTermMemoryProjectionV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldSessionProjectionV1,
} from '../types'
import { createTextOpenWorldConditionCatalogV1 } from './condition-dsl'
import { applyTextOpenWorldEffectPlanForReplayV1, validateTextOpenWorldEffectStateV1 } from './effect-dsl'
import {
  parseTextOpenWorldEffectsAppliedEventPayloadV1,
  parseTextOpenWorldRandomEvidenceV1,
  parseTextOpenWorldRandomResolvedEventPayloadV1,
} from './event-contract'
import { parseTextOpenWorldCommandEventPayloadV1 } from './command-contract'
import { parseTextOpenWorldMemoryCommittedEventPayloadV1 } from './runtime-memory-contract'
import { parseTextOpenWorldModulesV1 } from './modules'
import {
  createInitialTextOpenWorldInventoryV1,
  deriveTextOpenWorldEquippedItemKeysV1,
  deriveTextOpenWorldInventoryQuantitiesV1,
  deriveTextOpenWorldRemovableInventoryQuantitiesV1,
} from './inventory'
import { deriveTextOpenWorldPlayerStatsFromModulesV1 } from './player-stats'
import { deriveTextOpenWorldProgressionStatusV1 } from './progression'
import { createTextOpenWorldQuestTransitionCatalogV1 } from './quest-state-machine'
import { createTextOpenWorldObjectiveCatalogV1 } from './objective-state'
import { createTextOpenWorldQuestTrackingCatalogV1 } from './quest-tracking'
import {
  createInitialTextOpenWorldQuestInstancesV1,
  deriveTextOpenWorldQuestConditionProjectionV1,
} from './quests'
import { createTextOpenWorldRewardCatalogV1 } from './rewards'
import { parseTextOpenWorldRuntimePackageV1 } from './runtime-package'
import { createTextOpenWorldFastTravelCatalogV1 } from './fast-travel'
import { createTextOpenWorldWeatherCatalogV1, projectTextOpenWorldClockWeatherV1 } from './weather'
import { createTextOpenWorldActorScheduleCatalogV1, projectTextOpenWorldActorsV1 } from './actors'
import { deriveTextOpenWorldAttitudeByActorKeyV1 } from './relationships'
import { createTextOpenWorldCrimeCatalogV1 } from './crime'
import { createTextOpenWorldCombatStateMachineV1 } from './combat-state-machine'
import { createTextOpenWorldCombatActionCatalogV1 } from './combat-actions'
import { createTextOpenWorldCraftingCatalogV1 } from './crafting'
import { createInitialTextOpenWorldEconomyStateV1, createTextOpenWorldEconomyCatalogV1 } from './economy'
import { createTextOpenWorldDirectorCatalogV1 } from './director'

type Row = Record<string, unknown>
const STABLE_KEY = /^[a-z][a-z0-9._:-]{0,199}$/
const COMMAND_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_f4fd787c1d68ac13e380eb38", `[text-open-world-session] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function row(value: unknown, label: string | SfProjectCopyFragment): Row { if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label))); return value as Row }
function exact(value: Row, fields: readonly string[], label: string | SfProjectCopyFragment) { const expected = [...fields].sort(); const actual = Object.keys(value).sort(); if (expected.length !== actual.length || expected.some((field, index) => field !== actual[index])) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_8525acdc7fe0ddd6ec4dbae5",`${sfDetailP02}字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(',')))) }
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): number { if (!Number.isSafeInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP03}无效`,{p0:sfDetailP03}))(sfCopyParameter(label))); return Number(value) }
function token(value: unknown, label: string | SfProjectCopyFragment, pattern = STABLE_KEY): string { if (typeof value !== 'string' || !pattern.test(value)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP04}无效`,{p0:sfDetailP04}))(sfCopyParameter(label))); return value }
function enumToken<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T { if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP05}无效`,{p0:sfDetailP05}))(sfCopyParameter(label))); return value as T }
function nullableToken(value: unknown, label: string | SfProjectCopyFragment, pattern = STABLE_KEY): string | null { return value == null ? null : token(value, label, pattern) }
function uniqueTokens(value: unknown, label: string | SfProjectCopyFragment, pattern = STABLE_KEY): string[] { if (!Array.isArray(value)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_0e03bfb7411bb2074bf88bc0",`${sfDetailP06}必须是数组`,{p0:sfDetailP06}))(sfCopyParameter(label))); const parsed = value.map((item, index) => token(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), pattern)); if (new Set(parsed).size !== parsed.length) fail(((sfDetailP07)=>new SfProjectCopyText("/source_7f039c11a031e6ab37de339b",`${sfDetailP07}不能重复`,{p0:sfDetailP07}))(sfCopyParameter(label))); return parsed }
function json(event: ProductRuntimeEvent): unknown { try { return JSON.parse(event.payloadJson) } catch { fail(((sfDetailP08)=>new SfProjectCopyText("/source_e5a9a04f450afe52a8ed269a",`事件${sfDetailP08}不是合法JSON`,{p0:sfDetailP08}))(sfCopyParameter(event.sequence))) } }

function parseLongTermMemoryProjectionV1(input: {
  value: unknown
  modules: TextOpenWorldParsedModulesV1
  lastEventSequence: number
}): TextOpenWorldLongTermMemoryProjectionV1 {
  const memory = row(input.value, 'memory')
  exact(memory, ['version', 'records', 'actorKnowledgeByActorKey'], 'memory')
  if (memory.version !== 1) fail(new SfProjectCopyText("/source_639bb084e5df033bec1f7078",'memory.version无效'))
  const actorKeys = new Set(input.modules.actors.actors.map(actor => actor.key))
  const knowledgeKeys = new Set(input.modules.knowledge.entries.map(entry => entry.key))
  const actorKnowledgeByActorKey: Record<string, string[]> = {}
  const actorKnowledge = row(memory.actorKnowledgeByActorKey, 'memory.actorKnowledgeByActorKey')
  for (const [actorKey, value] of Object.entries(actorKnowledge)) {
    if (!actorKeys.has(actorKey)) fail(((sfDetailP09)=>new SfProjectCopyText("/source_ce618285b0f9aecdddc4d8fe",`长期记忆引用未知Actor:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(actorKey)))
    const keys = uniqueTokens(value, `memory.actorKnowledgeByActorKey.${actorKey}`)
    if (keys.some(key => !knowledgeKeys.has(key))) fail(((sfDetailP010)=>new SfProjectCopyText("/source_14e33ac341d686cdd986f6c9",`Actor长期记忆引用未知知识:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(actorKey)))
    actorKnowledgeByActorKey[actorKey] = keys
  }
  if (!Array.isArray(memory.records) || memory.records.length > 64) fail(new SfProjectCopyText("/source_1775d1c34becc8c6ec32e7d0",'长期记忆记录最多64项'))
  const seenMemoryKeys = new Set<string>()
  const seenDialogueHashes = new Set<string>()
  const records = memory.records.map((value, index) => {
    const item = row(value, `memory.records[${index}]`)
    exact(item, [
      'memoryKey', 'kind', 'subjectKey', 'sceneKey', 'actorKey', 'summary',
      'coveredEventSequences', 'coveredEventHashes', 'playerKnowledgeKeys', 'actorKnowledgeKeys',
      'sourceDialogueKnowledgeKeys', 'openThreadKeys', 'sourceDialogueHash', 'candidateHash',
      'contextManifestHash', 'adoptionHash', 'worldMinute', 'committedSequence', 'inherited',
    ], `memory.records[${index}]`)
    const parsed = parseTextOpenWorldMemoryCommittedEventPayloadV1({
      schema: 'storyforge.text-open-world.memory-committed-event', version: 1,
      memoryKey: item.memoryKey, kind: item.kind, subjectKey: item.subjectKey,
      sceneKey: item.sceneKey, actorKey: item.actorKey, summary: item.summary,
      coveredEventSequences: item.coveredEventSequences, coveredEventHashes: item.coveredEventHashes,
      playerKnowledgeKeys: item.playerKnowledgeKeys, actorKnowledgeKeys: item.actorKnowledgeKeys,
      sourceDialogueKnowledgeKeys: item.sourceDialogueKnowledgeKeys, openThreadKeys: item.openThreadKeys,
      sourceDialogueHash: item.sourceDialogueHash, candidateHash: item.candidateHash,
      contextManifestHash: item.contextManifestHash, adoptionHash: item.adoptionHash,
      worldMinute: item.worldMinute,
    })
    if (seenMemoryKeys.has(parsed.memoryKey) || seenDialogueHashes.has(parsed.sourceDialogueHash)) {
      fail(new SfProjectCopyText("/source_b2a4ea5dd58a31cc9b55c25a",'长期记忆记录键或对话窗口Hash重复'))
    }
    seenMemoryKeys.add(parsed.memoryKey); seenDialogueHashes.add(parsed.sourceDialogueHash)
    if (parsed.actorKey != null && !actorKeys.has(parsed.actorKey)) fail(new SfProjectCopyText("/source_1362696b0ab9385fa127d3a7",'长期记忆引用未知Actor'))
    if (parsed.sceneKey != null && !input.modules.narrative.scenes.some(scene => scene.key === parsed.sceneKey)) fail(new SfProjectCopyText("/source_3a2bc63be8c845528f4c1882",'长期记忆引用未知Scene'))
    if ([...parsed.playerKnowledgeKeys, ...parsed.actorKnowledgeKeys, ...parsed.sourceDialogueKnowledgeKeys]
      .some(key => !knowledgeKeys.has(key))) fail(new SfProjectCopyText("/source_1b39f5a2a27020ca9860e04b",'长期记忆引用未知Knowledge'))
    const committedSequence = integer(item.committedSequence, `memory.records[${index}].committedSequence`)
    if (typeof item.inherited !== 'boolean') fail(new SfProjectCopyText("/source_95fcf21b1f8c3ac0cc611b6e",'长期记忆inherited必须是boolean'))
    if (item.inherited) {
      if (committedSequence !== 0 || parsed.coveredEventSequences.length || parsed.coveredEventHashes.length) {
        fail(new SfProjectCopyText("/source_cf8d53e8c23891e1f671cbf2",'继承记忆不得引用子分支本地事件序号'))
      }
    } else if (committedSequence < 1 || committedSequence > input.lastEventSequence
      || parsed.coveredEventSequences.some(sequence => sequence >= committedSequence)) {
      fail(new SfProjectCopyText("/source_da37452a68d7f1d8584b3233",'长期记忆事件序号无效'))
    }
    const { schema: _schema, version: _version, ...record } = parsed
    return { ...record, committedSequence, inherited: item.inherited }
  })
  return { version: 1, records, actorKnowledgeByActorKey }
}

function assertTextOpenWorldItemActionReplayBindingV1(input: {
  action: TextOpenWorldParsedModulesV1['actions']['actions'][number]
  effects: TextOpenWorldEffectDefinitionV1[]
  pendingActorKey: 'player' | 'system' | null
  pendingTargetKey: string | null
}): void {
  const category = input.action.category
  if (!['use', 'drop', 'equip', 'unequip'].includes(category)) return
  const ownedEffectKeys = new Set([
    ...input.action.costEffectKeys,
    ...input.action.successEffectKeys,
    ...input.action.failureEffectKeys,
  ])
  const candidates = input.effects.filter(effect => {
    if (!ownedEffectKeys.has(effect.key)) return false
    if (category === 'use') return effect.operation === 'remove-item' && effect.payload.reason === 'consume'
    if (category === 'drop') return effect.operation === 'remove-item' && effect.payload.reason === 'drop'
    return effect.operation === `${category}-item`
  })
  if (candidates.length !== 1) fail(new SfProjectCopyText("/source_fef4aeec2f492e36e9298253",'物品Action缺少唯一固定物品Effect'))
  const candidate = candidates[0]!
  const itemKey = candidate.operation === 'remove-item' || candidate.operation === 'equip-item' || candidate.operation === 'unequip-item'
    ? candidate.payload.itemKey
    : fail(new SfProjectCopyText("/source_56505129cff43c800d134cde",'物品Action固定Effect类型无效'))
  if (input.pendingActorKey !== 'player' || input.action.actorScope !== 'player'
    || input.action.targetScope !== 'item' || input.pendingTargetKey !== itemKey) {
    fail(new SfProjectCopyText("/source_189cdad8f667247ad439b95e",'物品Action与命令操作者或目标不一致'))
  }
}

function timePeriodKey(modules: TextOpenWorldParsedModulesV1, worldMinute: number): string {
  const minute = worldMinute % modules['time-weather'].minutesPerDay
  return modules['time-weather'].timePeriods.find(period => minute >= period.startMinute && minute < period.endMinute)?.key ?? fail(new SfProjectCopyText("/source_eb9e5ff20d8f07776aae03ff",'世界分钟无法映射时间段'))
}

function timePeriodStartWorldMinute(modules: TextOpenWorldParsedModulesV1, worldMinute: number): number {
  const periodKey = timePeriodKey(modules, worldMinute)
  const period = modules['time-weather'].timePeriods.find(item => item.key === periodKey) ?? fail(new SfProjectCopyText("/source_ea6b1479bcef4e5da2291d4b",'世界分钟无法映射时间段起点'))
  return Math.floor(worldMinute / modules['time-weather'].minutesPerDay) * modules['time-weather'].minutesPerDay + period.startMinute
}

function actorInitialState(modules: TextOpenWorldParsedModulesV1, actorKey: string, periodKey: string) {
  const actor = modules.actors.actors.find(item => item.key === actorKey) ?? fail(((sfDetailP011)=>new SfProjectCopyText("/source_badbbcc54e210e1af69524b3",`Actor不存在:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(actorKey)))
  const schedule = modules.actors.schedules.find(item => item.actorKey === actorKey)
  const entry = schedule?.entries.find(item => item.timePeriodKey === periodKey)
  return { alive: true, present: true, locationKey: entry?.locationKey ?? actor.homeLocationKey, scheduleState: entry?.activity ?? '空闲' }
}

function initialEffectState(runtimePackage: ReturnType<typeof parseTextOpenWorldRuntimePackageV1>, modules: TextOpenWorldParsedModulesV1): TextOpenWorldEffectStateV1 {
  const level = modules.actors.player.build.initialLevel; const attributes = structuredClone(modules.actors.player.build.attributes)
  const derivedStats = deriveTextOpenWorldPlayerStatsFromModulesV1({
    modules, level, attributes, equippedItemKeyBySlot: { weapon: null, armor: null, accessory: null },
  })
  const periodKey = timePeriodKey(modules, modules['time-weather'].initialWorldMinute)
  const regionKnowledgeByKey = Object.fromEntries(modules.world.regions.map(region => [region.key, region.initialKnowledge]))
  const initialRegionKey = modules.world.locations.find(location => location.key === modules.world.initialLocationKey)!.regionKey
  regionKnowledgeByKey[initialRegionKey] = 'visited'
  const initialInventory = createInitialTextOpenWorldInventoryV1(modules)
  const locationKnowledgeByKey = Object.fromEntries(modules.world.locations.map(location => [location.key, location.initialKnowledge]))
  locationKnowledgeByKey[modules.world.initialLocationKey] = 'visited'
  return {
    version: 1,
    player: {
      level, experience: modules.progression.levels[level - 1].cumulativeExperience,
      health: derivedStats.maximumHealth, maximumHealth: derivedStats.maximumHealth,
      skillResource: derivedStats.maximumSkillResource, maximumSkillResource: derivedStats.maximumSkillResource,
      attributes, statusKeys: [],
      learnedSkillKeys: [...modules.actors.player.build.learnedSkillKeys],
    },
    inventory: {
      ...initialInventory,
      equippedItemInstanceIdBySlot: { weapon: null, armor: null, accessory: null },
      knownRecipeKeys: modules.crafting.recipes.filter(recipe => recipe.learnedByDefault).map(recipe => recipe.key),
      currency: modules.actors.player.build.startingCurrency,
    },
    economy: createInitialTextOpenWorldEconomyStateV1(modules),
    director: emptyDirector(modules),
    quests: {
      instancesByKey: createInitialTextOpenWorldQuestInstancesV1(runtimePackage),
      resultTags: [],
      tracking: { primaryInstanceKey: null, pinnedInstanceKeys: [] },
    },
    map: {
      currentLocationKey: modules.world.initialLocationKey,
      revealedLocationKeys: modules.world.locations.filter(location => locationKnowledgeByKey[location.key] !== 'unknown').map(location => location.key),
      regionKnowledgeByKey, locationKnowledgeByKey,
      unlockedFastTravelPointKeys: modules.world.fastTravelPoints.filter(point => point.unlockedByDefault).map(point => point.key),
      openEdgeKeys: modules.world.edges.filter(edge => edge.conditionKeys.length === 0).map(edge => edge.key), travel: null,
    },
    time: {
      worldMinute: modules['time-weather'].initialWorldMinute,
      lastWeatherSettlementEpoch: Math.floor(modules['time-weather'].initialWorldMinute / modules['time-weather'].weatherUpdateIntervalMinutes),
      lastActorScheduleSettlementWorldMinute: timePeriodStartWorldMinute(modules, modules['time-weather'].initialWorldMinute),
      currentWeatherByRegionKey: Object.fromEntries(modules['time-weather'].regionWeatherTables.map(table => [table.regionKey, table.entries[0].weatherKey])),
      deadlineWorldMinuteByKey: {},
    },
    relationships: {
      morality: modules.relationships.morality.initial,
      factionAffinityByKey: Object.fromEntries(modules.actors.factions.map(faction => [faction.key, modules.relationships.factionAffinity.initial])),
      storyModifierByActorKey: {},
    },
    combat: null,
    actors: Object.fromEntries(modules.actors.actors.map(actor => [actor.key, actorInitialState(modules, actor.key, periodKey)])),
    world: {
      regionStateByKey: Object.fromEntries(modules.director.regionRules.map(rule => [rule.regionKey, [...rule.stateBands].sort((left, right) => right.minimumPressure - left.minimumPressure).find(band => rule.initialPressure >= band.minimumPressure)!.key])),
      regionPressureByKey: Object.fromEntries(modules.director.regionRules.map(rule => [rule.regionKey, rule.initialPressure])),
      factionStateByKey: Object.fromEntries(modules.actors.factions.map(faction => [faction.key, 'neutral'])),
      endingEligibleByKey: Object.fromEntries(modules.narrative.endings.map(ending => [ending.key, false])), flags: {},
    },
    knowledge: {
      visibilityByKey: Object.fromEntries(modules.knowledge.entries.map(entry => [entry.key, entry.initialPlayerVisibility])),
      readRumorKeys: [], earnedAchievementKeys: [], seenRandomEventKeys: [], history: [],
    },
    endings: { unlockedKeys: [], reachedKey: null }, appliedClaimKeys: [],
  }
}

function emptyDirector(modules: TextOpenWorldParsedModulesV1): TextOpenWorldDirectorProjectionV1 {
  return {
    drawCount: 0, generatedQuestInstanceCount: 0, revealedQuestInstanceKeys: [], activeQuestInstanceKeys: [],
    recentFingerprints: [], lastDrawWorldMinuteByRegionKey: {}, highIntensityStreak: 0,
    lastResolvedWorldMinuteBySourceKey: {},
    lastRegionSettlementWorldMinuteByRegionKey: Object.fromEntries(modules.world.regions.map(region => [region.key, modules['time-weather'].initialWorldMinute])),
    history: [],
  }
}

function parseDirectorRuntime(
  value: unknown,
  modules: TextOpenWorldParsedModulesV1,
  label: string,
  legacy: boolean,
): TextOpenWorldDirectorProjectionV1 {
  const director = row(value, label)
  exact(director, [
    'drawCount', 'generatedQuestInstanceCount', 'revealedQuestInstanceKeys', 'activeQuestInstanceKeys',
    'recentFingerprints', 'lastDrawWorldMinuteByRegionKey', 'highIntensityStreak',
    ...legacy ? [] : ['lastResolvedWorldMinuteBySourceKey', 'lastRegionSettlementWorldMinuteByRegionKey', 'history'],
  ], label)
  const recentFingerprints = Array.isArray(director.recentFingerprints)
    ? director.recentFingerprints.map((value, index) => {
        const item = row(value, sfCopyPath(["",".recentFingerprints[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
        exact(item, ['fingerprint', 'worldMinute'], sfCopyPath(["",".recentFingerprints[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
        return {
          fingerprint: token(item.fingerprint, sfCopyPath(["",".recentFingerprints[","].fingerprint"],[sfCopyParameter(label),sfCopyParameter(index)])),
          worldMinute: integer(item.worldMinute, sfCopyPath(["",".recentFingerprints[","].worldMinute"],[sfCopyParameter(label),sfCopyParameter(index)])),
        }
      })
    : fail(((sfDetailP012)=>new SfProjectCopyText("/source_733ee2c517e20ad80eba8462",`${sfDetailP012}.recentFingerprints必须是数组`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  const parseRegionMinuteMap = (rawValue: unknown, childLabel: string, complete: boolean) => {
    const raw = row(rawValue, childLabel); const result: Record<string, number> = {}
    for (const [regionKey, minute] of Object.entries(raw)) {
      if (!modules.world.regions.some(region => region.key === regionKey)) fail(((sfDetailP013)=>new SfProjectCopyText("/source_737ffe621ac2ceeb70ad4cb5",`未知Director地区:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(regionKey)))
      result[regionKey] = integer(minute, `${childLabel}.${regionKey}`)
    }
    if (complete && canonicalProductProductionJsonV2(Object.keys(result).sort()) !== canonicalProductProductionJsonV2(modules.world.regions.map(region => region.key).sort())) fail(((sfDetailP014)=>new SfProjectCopyText("/source_5c9ffe2b8691a820b29232c3",`${sfDetailP014}必须覆盖全部地区`,{p0:sfDetailP014}))(sfCopyParameter(childLabel)))
    return result
  }
  const lastDrawWorldMinuteByRegionKey = parseRegionMinuteMap(director.lastDrawWorldMinuteByRegionKey, `${label}.lastDrawWorldMinuteByRegionKey`, false)
  const sourceKeys = new Set([
    ...modules.director.templates.map(item => item.key),
    ...modules.director.randomEvents.map(item => item.key),
    ...modules.director.decks.flatMap(item => item.questKeys),
  ])
  const lastResolvedWorldMinuteBySourceKey: Record<string, number> = {}
  if (!legacy) {
    const raw = row(director.lastResolvedWorldMinuteBySourceKey, sfCopyPath(["",".lastResolvedWorldMinuteBySourceKey"],[sfCopyParameter(label)]))
    for (const [sourceKey, minute] of Object.entries(raw)) {
      if (!sourceKeys.has(sourceKey)) fail(((sfDetailP015)=>new SfProjectCopyText("/source_74390db178199fd90187eb87",`未知Director来源:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(sourceKey)))
      lastResolvedWorldMinuteBySourceKey[sourceKey] = integer(minute, `${label}.lastResolvedWorldMinuteBySourceKey.${sourceKey}`)
    }
  }
  const history = legacy ? [] : Array.isArray(director.history)
    ? director.history.map((value, index) => {
        const item = row(value, sfCopyPath(["",".history[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
        exact(item, ['drawNumber', 'worldMinute', 'regionKey', 'trigger', 'outcomeKind', 'sourceKey', 'questInstanceKey', 'variantTextKey', 'fingerprint', 'intensity'], sfCopyPath(["",".history[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const outcomeKind = enumToken(item.outcomeKind, ['blank', 'fixed-quest', 'template-quest', 'random-event'], sfCopyPath(["",".history[","].outcomeKind"],[sfCopyParameter(label),sfCopyParameter(index)]))
        const sourceKey = nullableToken(item.sourceKey, sfCopyPath(["",".history[","].sourceKey"],[sfCopyParameter(label),sfCopyParameter(index)]))
        if ((outcomeKind === 'blank') !== (sourceKey == null)) fail(((sfDetailP016,sfDetailP12)=>new SfProjectCopyText("/source_29b0a1a2674e1ea60ab00649",`${sfDetailP016}.history[${sfDetailP12}]来源与结果不一致`,{p0:sfDetailP016,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(index)))
        if (sourceKey && !sourceKeys.has(sourceKey)) fail(((sfDetailP017,sfDetailP13,sfDetailP2)=>new SfProjectCopyText("/source_950d1d0155994849f92f4ba5",`${sfDetailP017}.history[${sfDetailP13}]引用未知来源:${sfDetailP2}`,{p0:sfDetailP017,p1:sfDetailP13,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(index),sfCopyParameter(sourceKey)))
        return {
          drawNumber: integer(item.drawNumber, sfCopyPath(["",".history[","].drawNumber"],[sfCopyParameter(label),sfCopyParameter(index)]), 1),
          worldMinute: integer(item.worldMinute, sfCopyPath(["",".history[","].worldMinute"],[sfCopyParameter(label),sfCopyParameter(index)])),
          regionKey: token(item.regionKey, sfCopyPath(["",".history[","].regionKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
          trigger: enumToken(item.trigger, ['arrival', 'explore', 'talk', 'rest', 'quest-complete', 'time-batch', 'activity'], sfCopyPath(["",".history[","].trigger"],[sfCopyParameter(label),sfCopyParameter(index)])),
          outcomeKind,
          sourceKey,
          questInstanceKey: nullableToken(item.questInstanceKey, sfCopyPath(["",".history[","].questInstanceKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
          variantTextKey: nullableToken(item.variantTextKey, sfCopyPath(["",".history[","].variantTextKey"],[sfCopyParameter(label),sfCopyParameter(index)])),
          fingerprint: nullableToken(item.fingerprint, sfCopyPath(["",".history[","].fingerprint"],[sfCopyParameter(label),sfCopyParameter(index)])),
          intensity: integer(item.intensity, sfCopyPath(["",".history[","].intensity"],[sfCopyParameter(label),sfCopyParameter(index)]), 0, 10),
        }
      })
    : fail(((sfDetailP018)=>new SfProjectCopyText("/source_b255fd9941ce01c3f1b13066",`${sfDetailP018}.history必须是数组`,{p0:sfDetailP018}))(sfCopyParameter(label)))
  const lastRegionSettlementWorldMinuteByRegionKey = legacy
    ? Object.fromEntries(modules.world.regions.map(region => [region.key, modules['time-weather'].initialWorldMinute]))
    : parseRegionMinuteMap(director.lastRegionSettlementWorldMinuteByRegionKey, `${label}.lastRegionSettlementWorldMinuteByRegionKey`, true)
  return {
    drawCount: integer(director.drawCount, sfCopyPath(["",".drawCount"],[sfCopyParameter(label)])),
    generatedQuestInstanceCount: integer(director.generatedQuestInstanceCount, sfCopyPath(["",".generatedQuestInstanceCount"],[sfCopyParameter(label)])),
    revealedQuestInstanceKeys: uniqueTokens(director.revealedQuestInstanceKeys, sfCopyPath(["",".revealedQuestInstanceKeys"],[sfCopyParameter(label)])),
    activeQuestInstanceKeys: uniqueTokens(director.activeQuestInstanceKeys, sfCopyPath(["",".activeQuestInstanceKeys"],[sfCopyParameter(label)])),
    recentFingerprints,
    lastDrawWorldMinuteByRegionKey,
    highIntensityStreak: integer(director.highIntensityStreak, sfCopyPath(["",".highIntensityStreak"],[sfCopyParameter(label)])),
    lastResolvedWorldMinuteBySourceKey,
    lastRegionSettlementWorldMinuteByRegionKey,
    history,
  }
}

export function createInitialTextOpenWorldSessionProjectionV1(value: unknown): TextOpenWorldSessionProjectionV1 {
  const runtimePackage = parseTextOpenWorldRuntimePackageV1(value); const modules = parseTextOpenWorldModulesV1(runtimePackage); const state = initialEffectState(runtimePackage, modules)
  state.quests.tracking.primaryInstanceKey = Object.values(state.quests.instancesByKey)
    .find(instance => modules.quests.quests.find(definition => definition.key === instance.definitionKey)?.type === 'mainline'
      && instance.status === 'revealed')?.instanceKey ?? null
  validateTextOpenWorldEffectStateV1(state, modules)
  return {
    schema: 'storyforge.text-open-world.session-projection', version: 1, runtimePackage,
    ruleset: { key: runtimePackage.metadata.rulesetKey, version: runtimePackage.metadata.rulesetVersion }, state,
    actions: { completedOnceActionKeys: [], cooldownUntilWorldMinuteByActionKey: {} }, director: structuredClone(state.director),
    memory: { version: 1, records: [], actorKnowledgeByActorKey: {} },
    protocol: { pendingCommandId: null, pendingCommandSequence: null, pendingActionKey: null, pendingActorKey: null, pendingTargetKey: null, pendingCombatTransitionIntent: null, pendingActionQuantity: null, pendingActionItemKey: null, pendingDirectorTrigger: null, randomEvidence: [], lastCompletedCommandId: null, lastOutcomeFingerprint: null },
    lastEventSequence: 0,
  }
}

/**
 * Returns every byte-level InitialState shape that this reader still supports.
 *
 * Action module v1 Releases were published before quest tracking became part of
 * the session projection. Their immutable hash must remain verifiable even
 * though parsing that state now migrates it to the current in-memory shape.
 * New Builds always hash the first (current) candidate.
 */
export function createTextOpenWorldInitialProjectionCandidatesV1(value: unknown): unknown[] {
  const current = createInitialTextOpenWorldSessionProjectionV1(value)
  const modules = parseTextOpenWorldModulesV1(current.runtimePackage)
  const candidates: unknown[] = [current]
  // Releases produced before G6-08 freeze an otherwise current vNext initial
  // state without the product-owned memory projection. Keep that byte shape as
  // a verification candidate; parsing upgrades it to an empty in-memory view.
  const preMemory = structuredClone(current) as unknown as Row
  delete preMemory.memory
  candidates.push(preMemory)
  if (modules.actions.version === 1) {
    const legacy = structuredClone(current) as unknown as Row
    const legacyState = row(legacy.state, new SfProjectCopyText("/source_ccdbf82aa4544eb72863d17b",'legacy projection.state'))
    const legacyQuests = row(legacyState.quests, new SfProjectCopyText("/source_c7e28c0361427b77573cce9c",'legacy projection.state.quests'))
    delete legacyQuests.tracking
    candidates.push(legacy)
  }
  if (current.runtimePackage.modules.world.schemaVersion < 3) {
    for (const candidate of [...candidates]) {
      const legacy = structuredClone(candidate) as Row
      const legacyState = row(legacy.state, new SfProjectCopyText("/source_ccdbf82aa4544eb72863d17b",'legacy projection.state'))
      const legacyMap = row(legacyState.map, new SfProjectCopyText("/source_a3f55756320db7d878a7f5ad",'legacy projection.state.map'))
      delete legacyMap.locationKnowledgeByKey
      candidates.push(legacy)
    }
  }
  if (modules.actions.version < 5 || modules['time-weather'].version < 2) {
    for (const candidate of [...candidates]) {
      const legacy = structuredClone(candidate) as Row
      const legacyState = row(legacy.state, new SfProjectCopyText("/source_ccdbf82aa4544eb72863d17b",'legacy projection.state'))
      const legacyTime = row(legacyState.time, new SfProjectCopyText("/source_42c00ff9e775b4a61008ac02",'legacy projection.state.time'))
      delete legacyTime.lastWeatherSettlementEpoch
      candidates.push(legacy)
    }
  }
  if (modules.actions.version < 6) {
    for (const candidate of [...candidates]) {
      const legacy = structuredClone(candidate) as Row
      const legacyState = row(legacy.state, new SfProjectCopyText("/source_ccdbf82aa4544eb72863d17b",'legacy projection.state'))
      const legacyTime = row(legacyState.time, new SfProjectCopyText("/source_42c00ff9e775b4a61008ac02",'legacy projection.state.time'))
      delete legacyTime.lastActorScheduleSettlementWorldMinute
      candidates.push(legacy)
    }
  }
  if (modules.actions.version < 9) {
    for (const candidate of [...candidates]) {
      const legacy = structuredClone(candidate) as Row
      const legacyProtocol = row(legacy.protocol, new SfProjectCopyText("/source_55b857624d65195f74ff5736",'legacy projection.protocol'))
      delete legacyProtocol.pendingCombatTransitionIntent
      candidates.push(legacy)
    }
  }
  if (modules.actions.version < 12) {
    for (const candidate of [...candidates]) {
      const legacy = structuredClone(candidate) as Row
      const legacyProtocol = row(legacy.protocol, new SfProjectCopyText("/source_55b857624d65195f74ff5736",'legacy projection.protocol'))
      delete legacyProtocol.pendingActionQuantity
      candidates.push(legacy)
    }
  }
  if (modules.actions.version < 13 || modules.economy.sourceVersion < 2) {
    for (const candidate of [...candidates]) {
      const legacy = structuredClone(candidate) as Row
      const legacyState = row(legacy.state, new SfProjectCopyText("/source_ccdbf82aa4544eb72863d17b",'legacy projection.state'))
      delete legacyState.economy
      const legacyProtocol = row(legacy.protocol, new SfProjectCopyText("/source_55b857624d65195f74ff5736",'legacy projection.protocol'))
      delete legacyProtocol.pendingActionItemKey
      candidates.push(legacy)
    }
  }
  if (modules.actions.version < 14 || modules.director.sourceVersion < 2) {
    for (const candidate of [...candidates]) {
      const legacy = structuredClone(candidate) as Row
      const legacyState = row(legacy.state, new SfProjectCopyText("/source_ccdbf82aa4544eb72863d17b",'legacy projection.state'))
      delete legacyState.director
      const legacyKnowledge = row(legacyState.knowledge, new SfProjectCopyText("/source_3ab1726f1219689444ab3606",'legacy projection.state.knowledge'))
      delete legacyKnowledge.seenRandomEventKeys
      delete legacyKnowledge.history
      const legacyDirector = row(legacy.director, new SfProjectCopyText("/source_1821b9d059e36c59c3bb751d",'legacy projection.director'))
      delete legacyDirector.lastResolvedWorldMinuteBySourceKey
      delete legacyDirector.lastRegionSettlementWorldMinuteByRegionKey
      delete legacyDirector.history
      const legacyProtocol = row(legacy.protocol, new SfProjectCopyText("/source_55b857624d65195f74ff5736",'legacy projection.protocol'))
      delete legacyProtocol.pendingDirectorTrigger
      candidates.push(legacy)
    }
  }
  return candidates
}

export function parseTextOpenWorldSessionProjectionV1(value: unknown): TextOpenWorldSessionProjectionV1 {
  const parsed = row(value, 'projection')
  const hasMemory = Object.prototype.hasOwnProperty.call(parsed, 'memory')
  exact(parsed, ['schema', 'version', 'runtimePackage', 'ruleset', 'state', 'actions', 'director', ...hasMemory ? ['memory'] : [], 'protocol', 'lastEventSequence'], 'projection')
  if (parsed.schema !== 'storyforge.text-open-world.session-projection' || parsed.version !== 1) fail(new SfProjectCopyText("/source_33dbea382612879fba04eafb",'projection schema/version无效'))
  const runtimePackage = parseTextOpenWorldRuntimePackageV1(parsed.runtimePackage); const modules = parseTextOpenWorldModulesV1(runtimePackage)
  const lastEventSequence = integer(parsed.lastEventSequence, 'lastEventSequence')
  const ruleset = row(parsed.ruleset, 'ruleset'); exact(ruleset, ['key', 'version'], 'ruleset')
  if (ruleset.key !== runtimePackage.metadata.rulesetKey || ruleset.version !== runtimePackage.metadata.rulesetVersion) fail(new SfProjectCopyText("/source_b62f9015a3050637ed9362a3",'ruleset与RuntimePackage不一致'))
  const state = structuredClone(parsed.state) as unknown as TextOpenWorldEffectStateV1
  const legacyEconomyState = state as TextOpenWorldEffectStateV1 & { economy?: TextOpenWorldEffectStateV1['economy'] }
  if (!legacyEconomyState.economy) {
    if (modules.actions.version >= 13 && modules.economy.sourceVersion >= 2) fail(new SfProjectCopyText("/source_be2a85e0c08d55a94e1de2d5",'新版Session缺少经济运行状态'))
    legacyEconomyState.economy = createInitialTextOpenWorldEconomyStateV1(modules)
  }
  const legacyTime = state.time as TextOpenWorldEffectStateV1['time'] & { lastWeatherSettlementEpoch?: number }
  if (legacyTime.lastWeatherSettlementEpoch == null) {
    if (modules.actions.version >= 5 && modules['time-weather'].version >= 2) fail(new SfProjectCopyText("/source_0504b80d720f42c73d8175f3",'新版Session缺少天气结算周期游标'))
    legacyTime.lastWeatherSettlementEpoch = Math.floor(legacyTime.worldMinute / modules['time-weather'].weatherUpdateIntervalMinutes)
  }
  const legacyActorTime = state.time as TextOpenWorldEffectStateV1['time'] & { lastActorScheduleSettlementWorldMinute?: number }
  if (legacyActorTime.lastActorScheduleSettlementWorldMinute == null) {
    if (modules.actions.version >= 6) fail(new SfProjectCopyText("/source_64741c5eb28427b53beb0440",'新版Session缺少角色日程结算游标'))
    legacyActorTime.lastActorScheduleSettlementWorldMinute = timePeriodStartWorldMinute(modules, legacyActorTime.worldMinute)
  }
  const legacyQuests = state.quests as TextOpenWorldEffectStateV1['quests'] & { tracking?: TextOpenWorldEffectStateV1['quests']['tracking'] }
  if (!legacyQuests.tracking) {
    legacyQuests.tracking = {
      primaryInstanceKey: Object.values(legacyQuests.instancesByKey)
        .find(instance => modules.quests.quests.find(definition => definition.key === instance.definitionKey)?.type === 'mainline'
          && ['revealed', 'accepted', 'active', 'suspended'].includes(instance.status))?.instanceKey ?? null,
      pinnedInstanceKeys: [],
    }
  }
  const legacyMap = state.map as TextOpenWorldEffectStateV1['map'] & { locationKnowledgeByKey?: TextOpenWorldEffectStateV1['map']['locationKnowledgeByKey'] }
  if (!legacyMap.locationKnowledgeByKey) {
    legacyMap.locationKnowledgeByKey = Object.fromEntries(modules.world.locations.map(location => [location.key, 'unknown']))
    legacyMap.revealedLocationKeys.forEach(locationKey => { legacyMap.locationKnowledgeByKey![locationKey] = 'heard' })
    legacyMap.locationKnowledgeByKey[legacyMap.currentLocationKey] = 'visited'
  }
  const currentDirectorContract = modules.actions.version >= 14 && modules.director.sourceVersion >= 2
  const topLevelDirectorRow = row(parsed.director, 'director')
  const legacyTopLevelDirector = !Object.prototype.hasOwnProperty.call(topLevelDirectorRow, 'lastResolvedWorldMinuteBySourceKey')
  if (legacyTopLevelDirector && currentDirectorContract) fail(new SfProjectCopyText("/source_788ccfc945aa0d1e074d802a",'新版Session缺少完整Director镜像'))
  const stateWithLegacyDirector = state as TextOpenWorldEffectStateV1 & { director?: TextOpenWorldEffectStateV1['director'] }
  if (!stateWithLegacyDirector.director) {
    if (currentDirectorContract) fail(new SfProjectCopyText("/source_bdd379bf64fd171f99d43fa8",'新版Session缺少Director运行状态'))
    stateWithLegacyDirector.director = parseDirectorRuntime(parsed.director, modules, 'director', legacyTopLevelDirector)
  }
  const legacyKnowledge = state.knowledge as TextOpenWorldEffectStateV1['knowledge'] & {
    seenRandomEventKeys?: string[]
    history?: TextOpenWorldEffectStateV1['knowledge']['history']
  }
  if (!legacyKnowledge.seenRandomEventKeys || !legacyKnowledge.history) {
    if (currentDirectorContract) fail(new SfProjectCopyText("/source_d7584b3427d7d759552d89ba",'新版Session缺少玩家知识历程'))
    legacyKnowledge.seenRandomEventKeys ??= []
    legacyKnowledge.history ??= []
  }
  validateTextOpenWorldEffectStateV1(state, modules)
  if (Object.values(state.quests.instancesByKey).some(instance => instance.sourceContentHash !== runtimePackage.modules.quests.contentHash)) fail(new SfProjectCopyText("/source_3a3fb4490af57ec58a578ad3",'任务实例来源Hash与冻结Quest模块不一致'))
  const actions = row(parsed.actions, 'actions'); exact(actions, ['completedOnceActionKeys', 'cooldownUntilWorldMinuteByActionKey'], 'actions')
  const completedOnceActionKeys = uniqueTokens(actions.completedOnceActionKeys, 'actions.completedOnceActionKeys'); const actionKeys = new Set(modules.actions.actions.map(action => action.key)); completedOnceActionKeys.forEach(key => { if (!actionKeys.has(key)) fail(((sfDetailP019)=>new SfProjectCopyText("/source_9bb193641df9b2a82efa5616",`未知once Action:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(key))) })
  const cooldowns = row(actions.cooldownUntilWorldMinuteByActionKey, 'actions.cooldownUntilWorldMinuteByActionKey'); const cooldownUntilWorldMinuteByActionKey: Record<string, number> = {}; for (const [key, value] of Object.entries(cooldowns)) { if (!actionKeys.has(token(key, new SfProjectCopyText("/source_2188e61f252af95f632da967",'cooldown actionKey')))) fail(((sfDetailP020)=>new SfProjectCopyText("/source_8ed16b5c1eb66165da455152",`未知cooldown Action:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(key))); cooldownUntilWorldMinuteByActionKey[key] = integer(value, `cooldown.${key}`) }
  const director = parseDirectorRuntime(parsed.director, modules, 'director', legacyTopLevelDirector)
  if (currentDirectorContract && canonicalProductProductionJsonV2(state.director) !== canonicalProductProductionJsonV2(director)) fail(new SfProjectCopyText("/source_90575baeab4433145909c103",'EffectState与顶层Director镜像不一致'))
  state.director = structuredClone(director)
  const memory = hasMemory
    ? parseLongTermMemoryProjectionV1({ value: parsed.memory, modules, lastEventSequence })
    : { version: 1 as const, records: [], actorKnowledgeByActorKey: {} }
  const protocol = row(parsed.protocol, 'protocol')
  const legacyProtocol = !Object.prototype.hasOwnProperty.call(protocol, 'pendingTargetKey')
  const legacyCombatProtocol = !Object.prototype.hasOwnProperty.call(protocol, 'pendingCombatTransitionIntent')
  const legacyCraftingProtocol = !Object.prototype.hasOwnProperty.call(protocol, 'pendingActionQuantity')
  const legacyEconomyProtocol = !Object.prototype.hasOwnProperty.call(protocol, 'pendingActionItemKey')
  const legacyDirectorProtocol = !Object.prototype.hasOwnProperty.call(protocol, 'pendingDirectorTrigger')
  if (legacyCombatProtocol && modules.actions.version >= 9) fail(new SfProjectCopyText("/source_9daf4ec81cf698d5d61b67b4",'新版Session缺少战斗阶段命令游标'))
  if (legacyCraftingProtocol && modules.actions.version >= 12) fail(new SfProjectCopyText("/source_9636ef95fa3756d428334377",'新版Session缺少Action数量游标'))
  if (legacyEconomyProtocol && modules.actions.version >= 13) fail(new SfProjectCopyText("/source_fe4594f081df2d508a69db03",'新版Session缺少交易物品游标'))
  if (legacyDirectorProtocol && currentDirectorContract) fail(new SfProjectCopyText("/source_cf8e88b47f490df19bde0832",'新版Session缺少Director触发游标'))
  exact(protocol, [
    'pendingCommandId', 'pendingCommandSequence', 'pendingActionKey', 'pendingActorKey',
    ...legacyProtocol ? [] : ['pendingTargetKey'],
    ...legacyCombatProtocol ? [] : ['pendingCombatTransitionIntent'],
    ...legacyCraftingProtocol ? [] : ['pendingActionQuantity'],
    ...legacyEconomyProtocol ? [] : ['pendingActionItemKey'],
    ...legacyDirectorProtocol ? [] : ['pendingDirectorTrigger'],
    'randomEvidence', 'lastCompletedCommandId', 'lastOutcomeFingerprint',
  ], 'protocol')
  const pendingCommandId = nullableToken(protocol.pendingCommandId, 'protocol.pendingCommandId', COMMAND_ID); const pendingCommandSequence = protocol.pendingCommandSequence == null ? null : integer(protocol.pendingCommandSequence, 'protocol.pendingCommandSequence', 1); const pendingActionKey = nullableToken(protocol.pendingActionKey, 'protocol.pendingActionKey'); const pendingActorKey = nullableToken(protocol.pendingActorKey, 'protocol.pendingActorKey'); const pendingTargetKey = legacyProtocol ? null : nullableToken(protocol.pendingTargetKey, 'protocol.pendingTargetKey')
  const pendingCombatTransitionIntent = legacyCombatProtocol || protocol.pendingCombatTransitionIntent == null
    ? null
    : enumToken(protocol.pendingCombatTransitionIntent, ['begin-round', 'begin-turn', 'complete-turn', 'advance-turn', 'finish-victory', 'finish-defeat', 'finish-escaped'], 'protocol.pendingCombatTransitionIntent')
  const pendingActionQuantity = legacyCraftingProtocol || protocol.pendingActionQuantity == null
    ? null
    : integer(protocol.pendingActionQuantity, 'protocol.pendingActionQuantity', 1)
  const pendingActionItemKey = legacyEconomyProtocol ? null : nullableToken(protocol.pendingActionItemKey, 'protocol.pendingActionItemKey')
  const pendingDirectorTrigger = legacyDirectorProtocol || protocol.pendingDirectorTrigger == null
    ? null
    : enumToken<TextOpenWorldDirectorTriggerV1>(protocol.pendingDirectorTrigger, ['arrival', 'explore', 'talk', 'rest', 'quest-complete', 'time-batch', 'activity'], 'protocol.pendingDirectorTrigger')
  if ((pendingCommandId == null) !== (pendingCommandSequence == null) || (pendingCommandId == null) !== (pendingActionKey == null) || (pendingCommandId == null) !== (pendingActorKey == null)) fail(new SfProjectCopyText("/source_3f8a3ec7193cd81e60044090",'pending command字段必须同时存在或为空'))
  if (pendingCombatTransitionIntent != null && pendingCommandId == null) fail(new SfProjectCopyText("/source_27a0456a3071763b51573abd",'战斗阶段intent不能脱离pending command'))
  if (pendingActionQuantity != null && pendingCommandId == null) fail(new SfProjectCopyText("/source_7206f95039db853cbd1130cb",'Action数量不能脱离pending command'))
  if (pendingActionItemKey != null && pendingCommandId == null) fail(new SfProjectCopyText("/source_a1eb28763450cd7f95173982",'交易物品不能脱离pending command'))
  if (pendingDirectorTrigger != null && pendingCommandId == null) fail(new SfProjectCopyText("/source_6d98eae7cdbef9c330987538",'Director触发不能脱离pending command'))
  if (pendingActionKey && !actionKeys.has(pendingActionKey)) fail(new SfProjectCopyText("/source_5433da7b3e569e7dcea8bf2b",'pendingActionKey不存在'))
  if (pendingDirectorTrigger != null) {
    const pendingAction = modules.actions.actions.find(action => action.key === pendingActionKey)
    if (pendingAction?.category !== 'director-action') fail(new SfProjectCopyText("/source_c1ed6bbc978d153d849e7a86",'Director触发只能属于Director系统Action'))
  }
  const randomEvidence = Array.isArray(protocol.randomEvidence) ? protocol.randomEvidence.map((value, index) => { const item = row(value, `protocol.randomEvidence[${index}]`); exact(item, ['eventSequence', 'evidence'], `protocol.randomEvidence[${index}]`); return { eventSequence: integer(item.eventSequence, `protocol.randomEvidence[${index}].eventSequence`, 1), evidence: parseTextOpenWorldRandomEvidenceV1(item.evidence) } }) : fail(new SfProjectCopyText("/source_8ad33bf6a16f4fd0543ed033",'protocol.randomEvidence必须是数组'))
  if (new Set(randomEvidence.map(item => item.eventSequence)).size !== randomEvidence.length || randomEvidence.some((item, index) => item.eventSequence > lastEventSequence || (index > 0 && randomEvidence[index - 1].eventSequence >= item.eventSequence))) fail(new SfProjectCopyText("/source_b7de255545a7c62216229598",'protocol.randomEvidence序号无效'))
  if (pendingCommandSequence != null && pendingCommandSequence > lastEventSequence) fail(new SfProjectCopyText("/source_6ecd1e03ab32f368668ad381",'pendingCommandSequence超过投影序号'))
  const { revealedQuestInstanceKeys, activeQuestInstanceKeys, generatedQuestInstanceCount, highIntensityStreak } = director
  if (generatedQuestInstanceCount > modules.director.rules.maximumQuestInstances || revealedQuestInstanceKeys.length > modules.director.rules.globalMaximumRevealed || activeQuestInstanceKeys.length > modules.director.rules.globalMaximumActive || highIntensityStreak > modules.director.rules.highIntensityStreakLimit || director.history.length > modules.director.rules.historyLimit) fail(new SfProjectCopyText("/source_b8698629a81b14d3dca2287f",'director投影超过Release预算'))
  const directorInstanceKeys = new Set(Object.values(state.quests.instancesByKey).filter(instance => instance.sourceKind === 'director').map(instance => instance.instanceKey))
  const fixedQuestDefinitionKeys = new Set(modules.director.decks.flatMap(deck => deck.questKeys))
  const managedInstanceKeys = new Set(Object.values(state.quests.instancesByKey).filter(instance => instance.sourceKind === 'director' || fixedQuestDefinitionKeys.has(instance.definitionKey)).map(instance => instance.instanceKey))
  if (directorInstanceKeys.size !== generatedQuestInstanceCount) fail(new SfProjectCopyText("/source_f76c8734b808deeb2a920509",'director实例数量与任务实例账本不一致'))
  for (const instanceKey of [...revealedQuestInstanceKeys, ...activeQuestInstanceKeys]) if (!managedInstanceKeys.has(instanceKey)) fail(((sfDetailP021)=>new SfProjectCopyText("/source_8ce50f4851b4fe6bf8364279",`director引用未知管理任务实例:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(instanceKey)))
  const expectedRevealed = [...managedInstanceKeys].filter(instanceKey => ['revealed', 'accepted', 'active', 'suspended'].includes(state.quests.instancesByKey[instanceKey].status)).sort()
  const expectedActive = [...managedInstanceKeys].filter(instanceKey => ['accepted', 'active', 'suspended'].includes(state.quests.instancesByKey[instanceKey].status)).sort()
  if (canonicalProductProductionJsonV2([...revealedQuestInstanceKeys].sort()) !== canonicalProductProductionJsonV2(expectedRevealed)
    || canonicalProductProductionJsonV2([...activeQuestInstanceKeys].sort()) !== canonicalProductProductionJsonV2(expectedActive)) fail(new SfProjectCopyText("/source_7ca225b3cb8671388cf02e2a",'director任务预算镜像与任务状态不一致'))
  director.history.forEach((entry, index) => {
    if (!modules.world.regions.some(region => region.key === entry.regionKey) || entry.worldMinute > state.time.worldMinute || entry.drawNumber > director.drawCount || (index > 0 && director.history[index - 1].drawNumber >= entry.drawNumber)) fail(new SfProjectCopyText("/source_c4746f94cda0ba963a323067",'director历史顺序或引用无效'))
    if (entry.questInstanceKey != null && !state.quests.instancesByKey[entry.questInstanceKey]) fail(((sfDetailP022)=>new SfProjectCopyText("/source_003faf3a1684647237bd8c9c",`director历史引用未知任务实例:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(entry.questInstanceKey)))
  })
  Object.values(director.lastRegionSettlementWorldMinuteByRegionKey).forEach(minute => { if (minute > state.time.worldMinute) fail(new SfProjectCopyText("/source_1a90e10021d9695fb0cd64f6",'Director地区结算游标不能晚于世界时间')) })
  return {
    schema: 'storyforge.text-open-world.session-projection', version: 1, runtimePackage, ruleset: { key: token(ruleset.key, 'ruleset.key'), version: integer(ruleset.version, 'ruleset.version', 1) }, state,
    actions: { completedOnceActionKeys, cooldownUntilWorldMinuteByActionKey },
    director: structuredClone(director),
    memory,
    protocol: { pendingCommandId, pendingCommandSequence, pendingActionKey, pendingActorKey, pendingTargetKey, pendingCombatTransitionIntent, pendingActionQuantity, pendingActionItemKey, pendingDirectorTrigger, randomEvidence, lastCompletedCommandId: nullableToken(protocol.lastCompletedCommandId, 'protocol.lastCompletedCommandId', COMMAND_ID), lastOutcomeFingerprint: nullableToken(protocol.lastOutcomeFingerprint, 'protocol.lastOutcomeFingerprint', /^[a-f0-9]{64}$/) },
    lastEventSequence,
  }
}

export function applyTextOpenWorldSessionEventV1(current: TextOpenWorldSessionProjectionV1, event: ProductRuntimeEvent): TextOpenWorldSessionProjectionV1 {
  const projection = parseTextOpenWorldSessionProjectionV1(current)
  if (event.sequence <= projection.lastEventSequence) fail(((sfDetailP023,sfDetailP14)=>new SfProjectCopyText("/source_1614931be448df75ef8ceca2",`Session投影事件序号未前进:${sfDetailP023}->${sfDetailP14}`,{p0:sfDetailP023,p1:sfDetailP14}))(sfCopyParameter(projection.lastEventSequence),sfCopyParameter(event.sequence)))
  if (event.type === 'text-open-world.command.committed') {
    if (projection.protocol.pendingCommandId) fail(new SfProjectCopyText("/source_6a3483346fbd1cd831fac294",'上一命令尚未终结'))
    const command = parseTextOpenWorldCommandEventPayloadV1(json(event)); if (command.envelope.commandId !== event.commandId) fail(new SfProjectCopyText("/source_f0ef6e34f9f34b45bc826908",'命令事件索引不一致'))
    projection.protocol.pendingCommandId = command.envelope.commandId; projection.protocol.pendingCommandSequence = event.sequence; projection.protocol.pendingActionKey = command.envelope.actionKey; projection.protocol.pendingActorKey = command.envelope.actorKey; projection.protocol.pendingTargetKey = typeof command.envelope.payload.targetKey === 'string' ? command.envelope.payload.targetKey : null
    projection.protocol.pendingCombatTransitionIntent = typeof command.envelope.payload.combatTransitionIntent === 'string'
      ? enumToken<TextOpenWorldCombatTransitionIntentV1>(command.envelope.payload.combatTransitionIntent, ['begin-round', 'begin-turn', 'complete-turn', 'advance-turn', 'finish-victory', 'finish-defeat', 'finish-escaped'], new SfProjectCopyText("/source_8e574ac30b980d4eac0a159f",'command combatTransitionIntent'))
      : null
    const commandAction = parseTextOpenWorldModulesV1(projection.runtimePackage).actions.actions.find(action => action.key === command.envelope.actionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
    if (commandAction.category === 'director-action') {
      projection.protocol.pendingDirectorTrigger = enumToken<TextOpenWorldDirectorTriggerV1>(command.envelope.payload.directorTrigger, ['arrival', 'explore', 'talk', 'rest', 'quest-complete', 'time-batch', 'activity'], new SfProjectCopyText("/source_688f5157d28f33ffd4aaa071",'command directorTrigger'))
    } else {
      if (command.envelope.payload.directorTrigger != null) fail(new SfProjectCopyText("/source_e9411c1f9feba95ff011d99f",'非Director Action不能提交directorTrigger'))
      projection.protocol.pendingDirectorTrigger = null
    }
    if (commandAction.category === 'craft') {
      projection.protocol.pendingActionQuantity = integer(command.envelope.payload.quantity, new SfProjectCopyText("/source_af98744dc69b51edb6cfee7b",'command quantity'), 1)
      if (command.envelope.payload.itemKey != null) fail(new SfProjectCopyText("/source_96aa70c5eb3d27e1b5e5c2ed",'制作Action不能提交交易itemKey'))
      projection.protocol.pendingActionItemKey = null
    } else if (commandAction.category === 'buy' || commandAction.category === 'sell') {
      projection.protocol.pendingActionQuantity = integer(command.envelope.payload.quantity, new SfProjectCopyText("/source_af98744dc69b51edb6cfee7b",'command quantity'), 1)
      projection.protocol.pendingActionItemKey = token(command.envelope.payload.itemKey, new SfProjectCopyText("/source_f73f621002e5cf4bc846e570",'command itemKey'))
    } else {
      if (command.envelope.payload.quantity != null || command.envelope.payload.itemKey != null) fail(new SfProjectCopyText("/source_29cacbac9a3d8c1ceb91f3ec",'非制作或交易Action不能提交quantity/itemKey'))
      projection.protocol.pendingActionQuantity = null
      projection.protocol.pendingActionItemKey = null
    }
  } else if (event.type === 'text-open-world.random.resolved') {
    const pendingEvidence = projection.protocol.randomEvidence.filter(item => item.eventSequence > (projection.protocol.pendingCommandSequence ?? Number.MAX_SAFE_INTEGER))
    const random = parseTextOpenWorldRandomResolvedEventPayloadV1(json(event)); if (random.commandId !== projection.protocol.pendingCommandId || random.commandSequence !== projection.protocol.pendingCommandSequence || random.evidence.drawIndex !== pendingEvidence.length) fail(new SfProjectCopyText("/source_4247613a3952199c9cf23ab3",'随机事件不属于当前命令'))
    if (canonicalProductProductionJsonV2(random.ruleset) !== canonicalProductProductionJsonV2(projection.ruleset)) fail(new SfProjectCopyText("/source_e4e6aad29b47f8a14fbcb520",'随机事件ruleset不一致'))
    projection.protocol.randomEvidence.push({ eventSequence: event.sequence, evidence: random.evidence })
  } else if (event.type === 'text-open-world.effects.applied') {
    const applied = parseTextOpenWorldEffectsAppliedEventPayloadV1(json(event)); if (applied.commandId !== projection.protocol.pendingCommandId || applied.commandSequence !== projection.protocol.pendingCommandSequence) fail(new SfProjectCopyText("/source_f328cd15028a17a38f728f6f",'Effect事件不属于当前命令'))
    const pendingRandom = projection.protocol.randomEvidence.filter(item => item.eventSequence > (projection.protocol.pendingCommandSequence ?? Number.MAX_SAFE_INTEGER))
    const pendingRandomSequences = pendingRandom.map(item => item.eventSequence)
    if (canonicalProductProductionJsonV2(applied.ruleset) !== canonicalProductProductionJsonV2(projection.ruleset) || canonicalProductProductionJsonV2(applied.randomEventSequences) !== canonicalProductProductionJsonV2(pendingRandomSequences)) fail(new SfProjectCopyText("/source_7e4a18cbe905ef5718e19dbb",'Effect事件ruleset或随机序列不一致'))
    const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
    const dropEffectKeys = new Set(modules.items.dropTables.flatMap(table => table.entries.flatMap(entry => entry.quantityEffects.map(mapping => mapping.effectKey))))
    if (projection.protocol.pendingCombatTransitionIntent != null && applied.plan.authorization?.kind !== 'combat-transition') fail(new SfProjectCopyText("/source_b58359e1739e89e139c471f8",'战斗阶段命令缺少CombatTransition授权'))
    if (applied.plan.authorization?.kind === 'reward') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      const reward = modules.items.rewardContracts.find(item => item.key === authorization.rewardKey) ?? fail(new SfProjectCopyText("/source_b6a15bd5c0d7e47ecb957cf5",'奖励合同不存在'))
      if (reward.sourceKind === 'quest') {
        const instance = projection.state.quests.instancesByKey[authorization.sourceInstanceKey] ?? fail(new SfProjectCopyText("/source_c96b58955f6f06cb9b013546",'奖励任务实例不存在'))
        const definition = modules.quests.quests.find(item => item.key === instance.definitionKey) ?? fail(new SfProjectCopyText("/source_3591bcd038be8d17bea7e140",'奖励任务定义不存在'))
        if (projection.protocol.pendingTargetKey !== instance.instanceKey || projection.protocol.pendingActorKey !== 'player'
          || action.category !== 'claim-reward' || action.actorScope !== 'player' || action.targetScope !== 'quest'
          || definition.rewardContractKey !== reward.key || definition.claimActionKey !== action.key
          || instance.status !== 'completed' || instance.rewardClaimKey != null) fail(new SfProjectCopyText("/source_37175b44fc3eacd6b23a857b",'任务奖励领取授权与命令或任务状态不一致'))
      } else if (reward.sourceKind === 'combat') {
        const combat = projection.state.combat
        const encounter = modules.combat.encounters.find(item => item.rewardContractKey === reward.key) ?? fail(new SfProjectCopyText("/source_7af25fdc8503e95d89e357f0",'战斗奖励没有所属遭遇'))
        if (!combat || !('version' in combat) || combat.status !== 'victory' || combat.phase !== 'terminal'
          || combat.encounterKey !== encounter.key || authorization.sourceInstanceKey !== combat.instanceKey
          || projection.protocol.pendingTargetKey !== encounter.key || projection.protocol.pendingActorKey !== 'system'
          || action.category !== 'combat-reward-action' || action.actorScope !== 'system' || action.targetScope !== 'encounter') {
          fail(new SfProjectCopyText("/source_02ea15763acbf29d5a7f745d",'战斗奖励领取授权与命令或胜利状态不一致'))
        }
      }
      const conditionResults = Object.fromEntries(Object.entries(deriveTextOpenWorldContextsV1(projection).action.conditionResults).map(([key, result]) => [key, result.satisfied]))
      createTextOpenWorldRewardCatalogV1(projection.runtimePackage).assertAuthorization({
        claimKey: applied.plan.claimKey, effectKeys: applied.plan.effectKeys, authorization,
        evidence: pendingRandom.map(item => item.evidence), conditionResults,
      })
    } else if (applied.plan.authorization?.kind === 'quest-transition') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      const expectedEffectKeys = [...new Set([...action.costEffectKeys, ...action.successEffectKeys])]
      if (canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(expectedEffectKeys)) fail(new SfProjectCopyText("/source_73f0ec0b11b64b37b7cfa047",'任务迁移EffectPlan与命令Action不一致'))
      if (projection.protocol.pendingTargetKey !== authorization.instanceKey || action.targetScope !== 'quest') fail(new SfProjectCopyText("/source_47e44baa79167352d2a0d41f",'任务迁移授权与命令目标不一致'))
      if (action.actorScope !== projection.protocol.pendingActorKey) fail(new SfProjectCopyText("/source_00b7ab5737f1d3fd6f16c312",'任务迁移Action操作者不一致'))
      const intents = authorization.transitions.map(step => step.intent)
      if (action.category === 'accept-quest') {
        if (intents.join(',') !== 'accept,activate') fail(new SfProjectCopyText("/source_7fc515a93ab7feb70b1ce5a0",'接受任务必须原子完成accept与activate'))
      } else if (action.category === 'restart-quest') {
        if (intents.join(',') !== 'reoffer,reveal,accept,activate') fail(new SfProjectCopyText("/source_da8ca93f11d1f016b814413a",'重新接取任务必须原子完成reoffer、reveal、accept与activate'))
      } else if (action.category === 'abandon-quest') {
        if (intents.length !== 1 || intents[0] !== 'abandon') fail(new SfProjectCopyText("/source_40114d67df79143521786e25",'放弃任务Action只能执行abandon'))
      } else if (action.category !== 'quest-action' || action.actorScope !== 'system') fail(new SfProjectCopyText("/source_d65fbce53532de5b33b25773",'任务系统迁移必须使用system quest-action'))
      if (action.category === 'quest-action') {
        const conditionResults = deriveTextOpenWorldContextsV1(projection).action.conditionResults
        if (action.requirementConditionKeys.some(conditionKey => conditionResults[conditionKey]?.satisfied !== true)) fail(new SfProjectCopyText("/source_e57ccd2b40a86f8f309e3f0e",'任务系统迁移条件未满足'))
      }
      createTextOpenWorldQuestTransitionCatalogV1(projection.runtimePackage).assertAuthorization({ state: projection.state, authorization })
    } else if (applied.plan.authorization?.kind === 'quest-objective') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      const expectedEffectKeys = [...new Set([...action.costEffectKeys, ...action.successEffectKeys])]
      if (canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(expectedEffectKeys)) fail(new SfProjectCopyText("/source_23c33ba7073da1afe02cec5f",'Objective EffectPlan与命令Action不一致'))
      if (projection.protocol.pendingTargetKey !== authorization.instanceKey || projection.protocol.pendingActorKey !== 'player'
        || action.category !== 'objective-action' || action.actorScope !== 'player' || action.targetScope !== 'quest') fail(new SfProjectCopyText("/source_c60d70310f5d465f33202e4c",'Objective授权与命令目标不一致'))
      createTextOpenWorldObjectiveCatalogV1(projection.runtimePackage).assertAuthorization({ state: projection.state, authorization })
    } else if (applied.plan.authorization?.kind === 'quest-tracking') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      const expectedEffectKeys = [...new Set([...action.costEffectKeys, ...action.successEffectKeys])]
      const expectedCategory = authorization.operation === 'track' ? 'track' : 'untrack'
      if (canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(expectedEffectKeys)) fail(new SfProjectCopyText("/source_358b2c0e93bd30183ef09360",'任务追踪EffectPlan与命令Action不一致'))
      if (projection.protocol.pendingTargetKey !== authorization.instanceKey || projection.protocol.pendingActorKey !== 'player'
        || action.category !== expectedCategory || action.actorScope !== 'player' || action.targetScope !== 'quest') fail(new SfProjectCopyText("/source_b0a9cf23c83bb79d7e593275",'任务追踪授权与命令目标不一致'))
      createTextOpenWorldQuestTrackingCatalogV1(projection.runtimePackage).assertAuthorization({ state: projection.state, authorization })
    } else if (applied.plan.authorization?.kind === 'fast-travel') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      const expectedEffectKeys = [...new Set([...action.costEffectKeys, ...action.successEffectKeys])]
      const fastTravelEffect = action.successEffectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
        .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'fast-travel' }> => effect.operation === 'fast-travel')
        ?? fail(new SfProjectCopyText("/source_89356b9061ffbc8e99ea7f9a",'快速旅行Action缺少fast-travel Effect'))
      if (canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(expectedEffectKeys)) fail(new SfProjectCopyText("/source_4c0fce329fcf7bcb9eee81d3",'快速旅行EffectPlan与命令Action不一致'))
      if (projection.protocol.pendingTargetKey !== authorization.destinationLocationKey || projection.protocol.pendingActorKey !== 'player'
        || action.category !== 'fast-travel' || action.actorScope !== 'player' || action.targetScope !== 'location') fail(new SfProjectCopyText("/source_4d715908faba1738caa12196",'快速旅行授权与命令目标不一致'))
      createTextOpenWorldFastTravelCatalogV1(projection.runtimePackage, modules).assertAuthorization({ state: projection.state, effect: fastTravelEffect, authorization })
    } else if (applied.plan.authorization?.kind === 'weather-settlement') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      const expectedEffectKeys = [...new Set([...action.costEffectKeys, ...action.successEffectKeys])]
      if (canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(expectedEffectKeys)) fail(new SfProjectCopyText("/source_7dab3114fa248fa9464bfc08",'天气结算EffectPlan与命令Action不一致'))
      if (projection.protocol.pendingActorKey !== 'system' || projection.protocol.pendingTargetKey !== null
        || action.category !== 'weather-action' || action.actorScope !== 'system' || action.targetScope !== 'none') fail(new SfProjectCopyText("/source_242af4bf2f175c9567162e02",'天气结算授权与系统命令不一致'))
      createTextOpenWorldWeatherCatalogV1(projection.runtimePackage, modules).assertAuthorization({
        state: projection.state,
        authorization,
        evidence: pendingRandom.map(item => item.evidence),
      })
    } else if (applied.plan.authorization?.kind === 'actor-schedule-settlement') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      const expectedEffectKeys = [...new Set([...action.costEffectKeys, ...action.successEffectKeys])]
      if (canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(expectedEffectKeys)) fail(new SfProjectCopyText("/source_8f74d4bbee74cf42cf7d4772",'角色日程结算EffectPlan与命令Action不一致'))
      if (projection.protocol.pendingActorKey !== 'system' || projection.protocol.pendingTargetKey !== null
        || action.category !== 'actor-schedule-action' || action.actorScope !== 'system' || action.targetScope !== 'none') fail(new SfProjectCopyText("/source_2344db7de334773481298904",'角色日程结算授权与系统命令不一致'))
      createTextOpenWorldActorScheduleCatalogV1(projection.runtimePackage, modules).assertAuthorization({ state: projection.state, authorization })
    } else if (applied.plan.authorization?.kind === 'combat-transition') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      const expectedEffectKeys = [...new Set([...action.costEffectKeys, ...action.successEffectKeys])]
      if (canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(expectedEffectKeys)) fail(new SfProjectCopyText("/source_e9306fd6d5c8e229521c9220",'战斗阶段EffectPlan与命令Action不一致'))
      if (projection.protocol.pendingActorKey !== 'system' || projection.protocol.pendingTargetKey !== authorization.encounterKey
        || projection.protocol.pendingCombatTransitionIntent !== authorization.intent
        || action.category !== 'combat-state-action' || action.actorScope !== 'system' || action.targetScope !== 'encounter'
        || applied.outcome !== 'success' || applied.reason != null || applied.degradation != null) fail(new SfProjectCopyText("/source_3cd378495458323ace26cce9",'战斗阶段授权与系统命令不一致'))
      createTextOpenWorldCombatStateMachineV1(projection.runtimePackage, modules).assertAuthorization({ state: projection.state, authorization })
    } else if (applied.plan.authorization?.kind === 'combat-action') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      const authorizationSkill = authorization.skillKey == null
        ? null
        : modules.progression.skills.find(skill => skill.key === authorization.skillKey)
          ?? fail(new SfProjectCopyText("/source_3c24a096cc600099d60bc5b2",'战斗授权技能不存在'))
      const expectedTargetKey = authorization.actionKind === 'item'
        ? authorization.itemKey
        : authorization.actionKind !== 'enemy-skill' && authorizationSkill?.target === 'single-enemy'
          ? authorization.targetCombatantKeys[0]
          : null
      if (canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(authorization.effectKeys)
        || action.key !== authorization.actionKey || projection.protocol.pendingActorKey !== authorization.actorKey
        || projection.protocol.pendingTargetKey !== expectedTargetKey
        || !['combat-basic-attack', 'combat-skill', 'combat-item', 'combat-enemy-skill', 'escape'].includes(action.category)
        || applied.outcome !== 'success' || applied.reason != null || applied.degradation != null) fail(new SfProjectCopyText("/source_b7d4539468a1c558210ab3fe",'战斗行动授权与命令或Action不一致'))
      createTextOpenWorldCombatActionCatalogV1(projection.runtimePackage, modules).assertAuthorization({
        state: projection.state,
        authorization,
        evidence: pendingRandom.map(item => item.evidence),
        conditionResults: Object.fromEntries(Object.entries(deriveTextOpenWorldContextsV1(projection).action.conditionResults)
          .map(([key, result]) => [key, result.satisfied])),
      })
    } else if (applied.plan.authorization?.kind === 'crafting') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      if (projection.protocol.pendingActorKey !== 'player' || projection.protocol.pendingTargetKey !== authorization.recipeKey
        || projection.protocol.pendingActionQuantity !== authorization.quantity || projection.protocol.pendingActionItemKey !== null
        || action.category !== 'craft' || action.actorScope !== 'player' || action.targetScope !== 'recipe'
        || canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(action.successEffectKeys)
        || applied.outcome !== 'success' || applied.reason != null || applied.degradation != null) fail(new SfProjectCopyText("/source_aa6574f12e95bc6467782895",'制作授权与命令或Action不一致'))
      const conditionResults = deriveTextOpenWorldContextsV1(projection).action.conditionResults
      if (action.requirementConditionKeys.some(conditionKey => conditionResults[conditionKey]?.satisfied !== true)) fail(new SfProjectCopyText("/source_8c55e5190d72e15398703221",'制作Action条件未满足'))
      createTextOpenWorldCraftingCatalogV1(projection.runtimePackage, modules).assertAuthorization({ state: projection.state, authorization })
    } else if (applied.plan.authorization?.kind === 'transaction') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      if (projection.protocol.pendingActorKey !== 'player' || projection.protocol.pendingTargetKey !== authorization.vendorKey
        || projection.protocol.pendingActionQuantity !== authorization.quantity || projection.protocol.pendingActionItemKey !== authorization.itemKey
        || action.category !== authorization.transactionKind || action.actorScope !== 'player' || action.targetScope !== 'vendor'
        || canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(action.successEffectKeys)
        || applied.outcome !== 'success' || applied.reason != null || applied.degradation != null) fail(new SfProjectCopyText("/source_948222690dde6c70c5e3e8a8",'交易授权与命令或Action不一致'))
      const marker = applied.plan.effects[0]
      if (marker.operation !== 'perform-transaction' || marker.payload.kind !== authorization.transactionKind || marker.payload.vendorKey !== authorization.vendorKey) fail(new SfProjectCopyText("/source_6ca6fca9cf0fccea3aea3b49",'交易Effect与授权不一致'))
      const conditionResults = deriveTextOpenWorldContextsV1(projection).action.conditionResults
      if (action.requirementConditionKeys.some(conditionKey => conditionResults[conditionKey]?.satisfied !== true)) fail(new SfProjectCopyText("/source_f387966190710276b7db027e",'交易Action条件未满足'))
      createTextOpenWorldEconomyCatalogV1(projection.runtimePackage, modules).assertAuthorization({ state: projection.state, authorization })
    } else if (applied.plan.authorization?.kind === 'director-settlement') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      const markerEffectKeys = [...new Set([...action.costEffectKeys, ...action.successEffectKeys])]
      const expectedEffectKeys = [...markerEffectKeys, ...authorization.selection.effectKeys]
      if (canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(expectedEffectKeys)
        || projection.protocol.pendingActorKey !== 'system' || projection.protocol.pendingTargetKey !== null
        || projection.protocol.pendingDirectorTrigger !== authorization.trigger
        || action.category !== 'director-action' || action.actorScope !== 'system' || action.targetScope !== 'none'
        || applied.outcome !== 'success' || applied.reason != null || applied.degradation != null) fail(new SfProjectCopyText("/source_31842708e4ed8383c2caa038",'Director授权与系统命令不一致'))
      const conditionResults = Object.fromEntries(Object.entries(deriveTextOpenWorldContextsV1(projection).action.conditionResults)
        .map(([key, result]) => [key, result.satisfied]))
      createTextOpenWorldDirectorCatalogV1(projection.runtimePackage, modules).assertAuthorization({
        state: projection.state,
        authorization,
        conditionResults,
        evidence: pendingRandom.map(item => item.evidence),
      })
    } else if (applied.plan.authorization?.kind === 'crime') {
      const authorization = applied.plan.authorization
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      if (projection.protocol.pendingActorKey !== 'player' || projection.protocol.pendingTargetKey !== authorization.targetActorKey
        || action.actorScope !== 'player' || action.targetScope !== 'actor' || action.key !== authorization.actionKey
        || action.category !== authorization.crimeKind || applied.outcome !== authorization.outcome
        || canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(authorization.effectKeys)) {
        fail(new SfProjectCopyText("/source_5fa7e7321e095c677bc1bf89",'犯罪结果与命令、Action或Effect授权不一致'))
      }
      if (applied.outcome === 'failure' ? applied.reason?.code !== 'crime-attempt-failed' : applied.reason != null) fail(new SfProjectCopyText("/source_ccde9bd6bd5acd9afae0af50",'犯罪结果原因与成败不一致'))
      const conditionResults = deriveTextOpenWorldContextsV1(projection).action.conditionResults
      createTextOpenWorldCrimeCatalogV1(projection.runtimePackage, modules).assertAuthorization({
        state: projection.state,
        authorization,
        conditionResults,
      })
    } else {
      const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
      const outcomeEffectKeys = applied.outcome === 'failure' ? action.failureEffectKeys : action.successEffectKeys
      const expectedEffectKeys = [...new Set([...action.costEffectKeys, ...outcomeEffectKeys])]
      if (canonicalProductProductionJsonV2(applied.plan.effectKeys) !== canonicalProductProductionJsonV2(expectedEffectKeys)) fail(new SfProjectCopyText("/source_02a7f5bf0fae3e34af4bb978",'EffectPlan与命令Action不一致'))
      if (applied.plan.effectKeys.some(effectKey => dropEffectKeys.has(effectKey))) fail(new SfProjectCopyText("/source_494a3518daef4225cb913101",'掉落Effect缺少RewardContract授权'))
      if (['use', 'drop', 'equip', 'unequip'].includes(action.category)) {
        assertTextOpenWorldItemActionReplayBindingV1({
          action,
          effects: modules.actions.effects,
          pendingActorKey: projection.protocol.pendingActorKey === 'player' || projection.protocol.pendingActorKey === 'system'
            ? projection.protocol.pendingActorKey
            : projection.protocol.pendingActorKey === null ? null : fail(new SfProjectCopyText("/source_89a6b55d1f67a5f2dce54c86",'物品Action命令操作者无效')),
          pendingTargetKey: projection.protocol.pendingTargetKey,
        })
      }
      const actorStateEffect = applied.plan.effects.find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'change-actor-state' }> => effect.operation === 'change-actor-state')
      if (actorStateEffect) {
        if (projection.protocol.pendingTargetKey !== actorStateEffect.payload.actorKey || action.targetScope !== 'actor') fail(new SfProjectCopyText("/source_35cfe99d51a3c549c252273b",'Actor状态Effect与命令目标不一致'))
        if (actorStateEffect.payload.cause === 'player-attack') {
          if (projection.protocol.pendingActorKey !== 'player' || action.actorScope !== 'player' || action.category !== 'attack-actor') fail(new SfProjectCopyText("/source_e9f20e6aee1028edef4ca10a",'玩家攻击Actor结果必须来自受治理攻击Action'))
        } else if (projection.protocol.pendingActorKey !== 'system' || action.actorScope !== 'system' || action.category !== 'actor-state-action') {
          fail(new SfProjectCopyText("/source_1dc8b4d692655244e7b86f9c",'剧情或事件Actor结果必须来自受治理系统Action'))
        }
      }
      if (action.category === 'travel') {
        const start = action.successEffectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
          .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'start-travel' }> => effect.operation === 'start-travel')
          ?? fail(new SfProjectCopyText("/source_b958fa4f2d4fffb7d4bf7d93",'普通旅行Action缺少start-travel Effect'))
        if (projection.protocol.pendingActorKey !== 'player' || projection.protocol.pendingTargetKey !== start.payload.destinationLocationKey
          || !action.locationKeys.includes(projection.state.map.currentLocationKey)) fail(new SfProjectCopyText("/source_cd0705914949695a599b185e",'普通旅行命令与当前地点或目标不一致'))
      }
    }
    projection.state = applyTextOpenWorldEffectPlanForReplayV1(projection.runtimePackage, projection.state, applied.plan).state
    const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey) ?? fail(new SfProjectCopyText("/source_f3214e78503df77bad30765e",'命令Action不存在'))
    if (action.repeatPolicy === 'once' && !projection.actions.completedOnceActionKeys.includes(action.key)) projection.actions.completedOnceActionKeys.push(action.key)
    if (action.repeatPolicy === 'cooldown') projection.actions.cooldownUntilWorldMinuteByActionKey[action.key] = projection.state.time.worldMinute + (action.cooldownMinutes ?? 0)
    projection.protocol.lastCompletedCommandId = applied.commandId; projection.protocol.lastOutcomeFingerprint = applied.outcomeFingerprint
    projection.director = structuredClone(projection.state.director)
    projection.protocol.pendingCommandId = null; projection.protocol.pendingCommandSequence = null; projection.protocol.pendingActionKey = null; projection.protocol.pendingActorKey = null; projection.protocol.pendingTargetKey = null; projection.protocol.pendingCombatTransitionIntent = null; projection.protocol.pendingActionQuantity = null; projection.protocol.pendingActionItemKey = null; projection.protocol.pendingDirectorTrigger = null
  } else if (event.type === 'text-open-world.memory.committed') {
    if (projection.protocol.pendingCommandId) fail(new SfProjectCopyText("/source_d7f5b94e6596a96c14777925",'待处理命令期间不能写入长期记忆'))
    const memory = parseTextOpenWorldMemoryCommittedEventPayloadV1(json(event))
    if (event.commandId != null) fail(new SfProjectCopyText("/source_5937a4181f9759218bb712ee",'长期记忆事件不能绑定命令'))
    // baseSequence belongs to the shared ProductRuntime stream. Shared events
    // can advance it without entering this product-private projection; the
    // async event protocol validates the exact global predecessor.
    if (event.baseStateHash == null) fail(new SfProjectCopyText("/source_abf528a8e533520a8b8fa3ff",'长期记忆事件缺少基线状态Hash'))
    if (event.actorKey !== 'player') fail(new SfProjectCopyText("/source_76a393ac48527877888ba944",'长期记忆事件只能由玩家确认'))
    if (event.targetKey !== memory.actorKey) fail(new SfProjectCopyText("/source_7bacfb4c78da76f5086a7a96",'长期记忆事件目标角色不一致'))
    if (memory.worldMinute !== projection.state.time.worldMinute) fail(new SfProjectCopyText("/source_e577197ea012a88ab441d06c",'长期记忆世界时间与当前投影不一致'))
    if (memory.coveredEventSequences.some(sequence => sequence >= event.sequence)) fail(new SfProjectCopyText("/source_f654ee0d9709441e6c29503b",'长期记忆不能引用自身或未来事件'))
    if (projection.memory.records.some(record => record.memoryKey === memory.memoryKey
      || record.sourceDialogueHash === memory.sourceDialogueHash)) fail(new SfProjectCopyText("/source_ebd9809566e8ce08dc1ac430",'长期记忆窗口已经提交'))

    const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
    const knowledgeKeys = new Set(modules.knowledge.entries.map(entry => entry.key))
    const actor = memory.actorKey == null
      ? null
      : modules.actors.actors.find(item => item.key === memory.actorKey) ?? fail(new SfProjectCopyText("/source_2582d935fea6bcda635df3ac",'长期记忆Actor不存在'))
    const scene = memory.sceneKey == null || modules.narrative.version !== 2
      ? null
      : modules.narrative.scenes.find(item => item.key === memory.sceneKey) ?? fail(new SfProjectCopyText("/source_62e216d8582816f31d6c5b44",'长期记忆Scene不存在'))
    if (memory.kind === 'dialogue-window') {
      const actorState = actor ? projection.state.actors[actor.key] : null
      if (!actor || !scene || scene.actorKey !== actor.key || !actorState?.alive || !actorState.present
        || actorState.locationKey !== projection.state.map.currentLocationKey) {
        fail(new SfProjectCopyText("/source_5ce1326044883586d2145bd6",'长期对白记忆必须绑定当前地点仍在场的存活角色'))
      }
    }
    const acquiredActorKnowledge = new Set(actor ? projection.memory.actorKnowledgeByActorKey[actor.key] ?? [] : [])
    const actorKnownBefore = new Set(actor
      ? modules.knowledge.entries
        .filter(entry => entry.actorKeys.includes(actor.key) || acquiredActorKnowledge.has(entry.key))
        .map(entry => entry.key)
      : [])
    const sceneAllowed = new Set(scene?.allowedKnowledgeClaimKeys ?? [])
    if (memory.sourceDialogueKnowledgeKeys.some(key => !knowledgeKeys.has(key)
      || !actorKnownBefore.has(key) || !sceneAllowed.has(key))) {
      fail(new SfProjectCopyText("/source_a1f399253ff2ca0a5db531ea",'长期记忆引用了NPC当时不知道或场景不允许声明的知识'))
    }
    if (memory.sourceDialogueKnowledgeKeys.some(key => !memory.playerKnowledgeKeys.includes(key))) {
      fail(new SfProjectCopyText("/source_99f2f61e4e2e41f54e6200ac",'NPC实际引用知识必须进入玩家知识回执'))
    }
    const playerKnownBefore = new Set(Object.entries(projection.state.knowledge.visibilityByKey)
      .filter(([, visibility]) => visibility === 'known').map(([key]) => key))
    const dialogueKnown = new Set(memory.sourceDialogueKnowledgeKeys)
    if (memory.playerKnowledgeKeys.some(key => !knowledgeKeys.has(key)
      || (!playerKnownBefore.has(key) && !dialogueKnown.has(key)))) {
      fail(new SfProjectCopyText("/source_b06e812566c04b2b700834d6",'玩家长期记忆只能包含原已知或本窗口由NPC实际引用的知识'))
    }
    if (memory.actorKnowledgeKeys.some(key => !knowledgeKeys.has(key)
      || (!playerKnownBefore.has(key) && !dialogueKnown.has(key) && !actorKnownBefore.has(key)))) {
      fail(new SfProjectCopyText("/source_27fde0c9a619c5ffa69a81e4",'角色长期记忆只能包含玩家原已知、本窗口已说出或角色本来知道的知识'))
    }
    const visibleInstances = Object.values(projection.state.quests.instancesByKey)
      .filter(instance => !['locked', 'available'].includes(instance.status))
    const visibleDefinitions = new Set(visibleInstances.map(instance => instance.definitionKey))
    const openThreadKeys = new Set([
      ...visibleInstances.map(instance => instance.instanceKey),
      ...visibleDefinitions,
      ...modules.narrative.storylines.flatMap(storyline => storyline.stageKeys.some(stageKey => (
        modules.narrative.stages.find(stage => stage.key === stageKey)?.questKeys.some(key => visibleDefinitions.has(key))
      )) ? [storyline.key] : []),
    ])
    if (memory.openThreadKeys.some(key => !openThreadKeys.has(key))) fail(new SfProjectCopyText("/source_6823b30b5997f5fe1434b70d",'长期记忆引用了尚未公开的故事线程'))

    const regionKey = modules.world.locations.find(location => location.key === projection.state.map.currentLocationKey)!.regionKey
    for (const key of memory.playerKnowledgeKeys) {
      if (projection.state.knowledge.visibilityByKey[key] === 'known') continue
      projection.state.knowledge.visibilityByKey[key] = 'known'
      projection.state.knowledge.history.push({
        kind: 'knowledge-revealed', targetKey: key, sourceKey: memory.memoryKey,
        regionKey, worldMinute: projection.state.time.worldMinute,
      })
    }
    projection.state.knowledge.history = projection.state.knowledge.history.slice(-modules.director.rules.historyLimit)
    if (actor) {
      projection.memory.actorKnowledgeByActorKey[actor.key] = [...new Set([
        ...(projection.memory.actorKnowledgeByActorKey[actor.key] ?? []),
        ...memory.actorKnowledgeKeys,
      ])].sort()
    }
    const { schema: _schema, version: _version, ...memoryRecord } = memory
    projection.memory.records.push({ ...memoryRecord, committedSequence: event.sequence, inherited: false })
    projection.memory.records = projection.memory.records.slice(-64)
    validateTextOpenWorldEffectStateV1(projection.state, modules)
  } else fail(((sfDetailP024)=>new SfProjectCopyText("/source_c230c9a8dab62985a37bfd0d",`事件类型不属于vNext Session投影:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(event.type)))
  projection.lastEventSequence = event.sequence
  return parseTextOpenWorldSessionProjectionV1(projection)
}

export function deriveTextOpenWorldContextsV1(value: TextOpenWorldSessionProjectionV1): TextOpenWorldDerivedContextsV1 {
  const projection = parseTextOpenWorldSessionProjectionV1(value); const modules = parseTextOpenWorldModulesV1(projection.runtimePackage); const state = projection.state
  const clockWeather = projectTextOpenWorldClockWeatherV1({ runtimePackage: projection.runtimePackage, state, parsedModules: modules })
  const regionKey = clockWeather.regionKey; const periodKey = clockWeather.timePeriodKey
  const attitudeByActorKey = deriveTextOpenWorldAttitudeByActorKeyV1({
    runtimePackage: projection.runtimePackage,
    state,
    parsedModules: modules,
  })
  const playerStats = deriveTextOpenWorldPlayerStatsFromModulesV1({
    modules, level: state.player.level, attributes: state.player.attributes,
    equippedItemKeyBySlot: deriveTextOpenWorldEquippedItemKeysV1(modules, state.inventory),
  })
  const progression = deriveTextOpenWorldProgressionStatusV1(modules, state.player.experience)
  const inventoryQuantities = deriveTextOpenWorldInventoryQuantitiesV1(modules, state.inventory)
  const removableInventoryQuantities = deriveTextOpenWorldRemovableInventoryQuantitiesV1(modules, state.inventory)
  const questCondition = deriveTextOpenWorldQuestConditionProjectionV1(modules, state.quests)
  const condition: TextOpenWorldConditionEvaluationContextV1 = {
    player: {
      level: state.player.level, experience: state.player.experience,
      health: state.player.health, maximumHealth: playerStats.maximumHealth,
      skillResource: state.player.skillResource, maximumSkillResource: playerStats.maximumSkillResource,
      morality: state.relationships.morality, attributes: structuredClone(state.player.attributes), statusKeys: [...state.player.statusKeys],
      ...(modules.actions.version >= 20 ? { learnedSkillKeys: state.player.learnedSkillKeys } : {}),
    },
    inventory: { itemQuantities: inventoryQuantities, currency: state.inventory.currency, equippedItemKeys: Object.values(deriveTextOpenWorldEquippedItemKeysV1(modules, state.inventory)).filter((key): key is string => key != null), knownRecipeKeys: [...state.inventory.knownRecipeKeys] },
    quests: { ...questCondition, resultTags: [...state.quests.resultTags] },
    map: { currentLocationKey: state.map.currentLocationKey, regionKnowledgeByKey: structuredClone(state.map.regionKnowledgeByKey), locationKnowledgeByKey: structuredClone(state.map.locationKnowledgeByKey), unlockedFastTravelPointKeys: [...state.map.unlockedFastTravelPointKeys], openEdgeKeys: [...state.map.openEdgeKeys] },
    time: { worldMinute: state.time.worldMinute, minutesPerDay: modules['time-weather'].minutesPerDay, timePeriodKey: periodKey, weatherKey: state.time.currentWeatherByRegionKey[regionKey], deadlineWorldMinuteByKey: structuredClone(state.time.deadlineWorldMinuteByKey) },
    relations: { factionAffinityByKey: structuredClone(state.relationships.factionAffinityByKey), attitudeByActorKey, storyModifierByActorKey: structuredClone(state.relationships.storyModifierByActorKey) },
    actors: Object.fromEntries(modules.actors.actors.map(actor => [actor.key, { ...state.actors[actor.key], protected: actor.protected }])),
    world: { flags: structuredClone(state.world.flags), regionPressureByKey: structuredClone(state.world.regionPressureByKey), factionStateByKey: structuredClone(state.world.factionStateByKey), endingEligibleByKey: structuredClone(state.world.endingEligibleByKey) },
    knowledge: { visibilityByKey: structuredClone(state.knowledge.visibilityByKey), readRumorKeys: [...state.knowledge.readRumorKeys], earnedAchievementKeys: [...state.knowledge.earnedAchievementKeys] },
  }
  const evaluations = createTextOpenWorldConditionCatalogV1(projection.runtimePackage).evaluateMany(modules.actions.conditions.map(item => item.key), condition)
  const projectedActors = projectTextOpenWorldActorsV1({
    runtimePackage: projection.runtimePackage,
    state,
    attitudeByActorKey,
  })
  const actorTargets = projectedActors.map(actor => actor.key)
  const activeCombat = state.combat && 'version' in state.combat ? state.combat : null
  const action: TextOpenWorldActionProjectionContextV1 = {
    actorKey: 'player', currentLocationKey: state.map.currentLocationKey, worldMinute: state.time.worldMinute,
    playerHealth: state.player.health, combatStatus: state.combat?.status ?? null,
    combatEncounterKey: state.combat?.encounterKey ?? null,
    combatPhase: activeCombat?.phase ?? null,
    activeCombatantKey: activeCombat?.activeCombatantKey ?? null,
    learnedSkillKeys: [...state.player.learnedSkillKeys],
    skillResource: state.player.skillResource,
    combatSkillCooldownRemainingTurnsBySkillKey: activeCombat
      ? Object.fromEntries(modules.progression.skills.map(skill => [
          skill.key,
          Math.max(0, (activeCombat.cooldownUntilRoundBySkillKey?.[skill.key] ?? 0) - activeCombat.round),
        ]))
      : {},
    reachedEndingKey: state.endings.reachedKey,
    knownRecipeKeys: [...state.inventory.knownRecipeKeys],
    inventoryQuantities: structuredClone(inventoryQuantities),
    removableInventoryQuantities: structuredClone(removableInventoryQuantities),
    conditionResults: Object.fromEntries(Object.entries(evaluations).map(([key, result]) => [key, { satisfied: result.satisfied, publicReason: result.publicReason }])),
    openEdgeKeys: [...state.map.openEdgeKeys],
    unlockedFastTravelPointKeys: [...state.map.unlockedFastTravelPointKeys],
    completedOnceActionKeys: [...projection.actions.completedOnceActionKeys], cooldownUntilWorldMinuteByActionKey: structuredClone(projection.actions.cooldownUntilWorldMinuteByActionKey),
    validTargetKeysByScope: {
      actor: actorTargets, location: [...state.map.revealedLocationKeys], item: Object.keys(inventoryQuantities),
      quest: Object.values(state.quests.instancesByKey).filter(instance => !['locked', 'available'].includes(instance.status)).map(instance => instance.instanceKey),
      vendor: projectedActors.flatMap(actor => actor.availableServices.map(service => service.key)),
      encounter: modules.combat.encounters.filter(encounter => encounter.locationKey === state.map.currentLocationKey).map(encounter => encounter.key),
      combatant: state.combat && 'version' in state.combat
        ? state.combat.enemies.filter(enemy => !enemy.defeated).map(enemy => enemy.combatantKey)
        : [],
      recipe: modules.crafting.recipes.map(recipe => recipe.key),
    },
    questDefinitionKeyByInstanceKey: Object.fromEntries(Object.values(state.quests.instancesByKey).map(instance => [instance.instanceKey, instance.definitionKey])),
    questStatusByInstanceKey: Object.fromEntries(Object.values(state.quests.instancesByKey).map(instance => [instance.instanceKey, instance.status])),
    questStageKeyByInstanceKey: Object.fromEntries(Object.values(state.quests.instancesByKey).map(instance => [instance.instanceKey, instance.currentStageKey])),
    questObjectiveStatusByInstanceKey: Object.fromEntries(Object.values(state.quests.instancesByKey).map(instance => [instance.instanceKey, structuredClone(instance.objectiveStatusByKey)])),
    questRewardClaimKeyByInstanceKey: Object.fromEntries(Object.values(state.quests.instancesByKey).map(instance => [instance.instanceKey, instance.rewardClaimKey])),
    questDeadlineWorldMinuteByInstanceKey: Object.fromEntries(Object.values(state.quests.instancesByKey).map(instance => [instance.instanceKey, instance.deadlineWorldMinute])),
    primaryTrackedQuestInstanceKey: state.quests.tracking.primaryInstanceKey,
    pinnedQuestInstanceKeys: [...state.quests.tracking.pinnedInstanceKeys],
  }
  return { condition, action, playerStats, progression }
}

export function rebaseTextOpenWorldSessionProjectionForBranchV1(value: TextOpenWorldSessionProjectionV1): TextOpenWorldSessionProjectionV1 {
  const projection = parseTextOpenWorldSessionProjectionV1(value)
  if (projection.protocol.pendingCommandId) fail(new SfProjectCopyText("/source_e628ed3f021dabd8f550e80d",'不能从尚未终结的命令批次创建分支'))
  if (projection.state.endings.reachedKey != null) fail(new SfProjectCopyText("/source_93a05f9e7fb12f5e1a561aeb",'不能从已抵达结局的状态创建分支'))
  projection.protocol = {
    pendingCommandId: null, pendingCommandSequence: null, pendingActionKey: null, pendingActorKey: null, pendingTargetKey: null, pendingCombatTransitionIntent: null, pendingActionQuantity: null, pendingActionItemKey: null,
    pendingDirectorTrigger: null, randomEvidence: [], lastCompletedCommandId: null, lastOutcomeFingerprint: null,
  }
  projection.memory.records = projection.memory.records.map(record => ({
    ...record,
    coveredEventSequences: [],
    coveredEventHashes: [],
    committedSequence: 0,
    inherited: true,
  }))
  projection.lastEventSequence = 0
  return parseTextOpenWorldSessionProjectionV1(projection)
}
