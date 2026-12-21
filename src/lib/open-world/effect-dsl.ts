import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from '../product-production/hash'
import type {
  TextOpenWorldEffectChangeV1,
  TextOpenWorldEffectDefinitionV1,
  TextOpenWorldEffectImpactDomainV1,
  TextOpenWorldEffectPlanV1,
  TextOpenWorldEffectReceiptV1,
  TextOpenWorldEffectStateV1,
  TextOpenWorldActorScheduleSettlementAuthorizationV1,
  TextOpenWorldFastTravelAuthorizationV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldObjectiveAuthorizationV1,
  TextOpenWorldQuestTransitionAuthorizationV1,
  TextOpenWorldQuestTrackingAuthorizationV1,
  TextOpenWorldQuestStatusV1,
  TextOpenWorldRuntimePackageV1,
  TextOpenWorldWeatherSettlementAuthorizationV1,
  TextOpenWorldDirectorSettlementAuthorizationV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'
import { createTextOpenWorldObjectiveCatalogV1, type TextOpenWorldObjectiveCatalogV1 } from './objective-state'
import { createTextOpenWorldQuestTrackingCatalogV1, type TextOpenWorldQuestTrackingCatalogV1 } from './quest-tracking'
import {
  createTextOpenWorldItemInstanceIdV1,
  deriveTextOpenWorldEquippedItemKeysV1,
} from './inventory'
import { deriveTextOpenWorldPlayerStatsFromModulesV1 } from './player-stats'
import { levelForTextOpenWorldExperienceV1 } from './progression'
import {
  createTextOpenWorldQuestTransitionCatalogV1,
  type TextOpenWorldQuestTransitionCatalogV1,
} from './quest-state-machine'
import { createTextOpenWorldQuestInstanceKeyV1 } from './quests'
import { createTextOpenWorldFastTravelCatalogV1, type TextOpenWorldFastTravelCatalogV1 } from './fast-travel'
import { createTextOpenWorldWeatherCatalogV1, type TextOpenWorldWeatherCatalogV1 } from './weather'
import {
  createTextOpenWorldActorLifecycleCatalogV1,
  createTextOpenWorldActorScheduleCatalogV1,
  type TextOpenWorldActorLifecycleCatalogV1,
  type TextOpenWorldActorScheduleCatalogV1,
} from './actors'
import { createTextOpenWorldCrimeCatalogV1 } from './crime'
import {
  createTextOpenWorldCombatStateMachineV1,
  validateTextOpenWorldCombatRuntimeStateV1,
} from './combat-state-machine'
import { createTextOpenWorldCombatActionCatalogV1 } from './combat-actions'
import { createTextOpenWorldCraftingCatalogV1 } from './crafting'
import { createTextOpenWorldEconomyCatalogV1 } from './economy'
import { createTextOpenWorldDirectorCatalogV1 } from './director'

type Row = Record<string, unknown>
type Refs = ReturnType<typeof references>

const KEY = /^[a-z][a-z0-9._:-]{0,199}$/
const CLAIM_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const QUEST_STATUSES: TextOpenWorldQuestStatusV1[] = ['locked', 'available', 'revealed', 'accepted', 'active', 'suspended', 'completed', 'failed', 'expired', 'abandoned', 'withdrawn']

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_27b9cb7b88ff06096c80169d", `[text-open-world-effect] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function row(value: unknown, label: string | SfProjectCopyFragment): Row { if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label))); return value as Row }
function exact(value: Row, fields: readonly string[], label: string | SfProjectCopyFragment) {
  const expected = [...fields].sort(); const actual = Object.keys(value).sort()
  if (expected.length !== actual.length || expected.some((field, index) => field !== actual[index])) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_8525acdc7fe0ddd6ec4dbae5",`${sfDetailP02}字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}
function key(value: unknown, label: string | SfProjectCopyFragment, pattern = KEY): string { if (typeof value !== 'string' || !pattern.test(value)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP03}无效`,{p0:sfDetailP03}))(sfCopyParameter(label))); return value }
function text(value: unknown, label: string | SfProjectCopyFragment): string { if (typeof value !== 'string' || !value.trim() || value.length > 1000) fail(((sfDetailP04)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP04}无效`,{p0:sfDetailP04}))(sfCopyParameter(label))); return value.trim() }
function bool(value: unknown, label: string | SfProjectCopyFragment): boolean { if (typeof value !== 'boolean') fail(((sfDetailP05)=>new SfProjectCopyText("/source_e09ce235f12089088468493c",`${sfDetailP05}必须是boolean`,{p0:sfDetailP05}))(sfCopyParameter(label))); return value }
function boolOrNull(value: unknown, label: string | SfProjectCopyFragment): boolean | null { if (value !== null && typeof value !== 'boolean') fail(((sfDetailP06)=>new SfProjectCopyText("/source_c128cedd94aa900954627900",`${sfDetailP06}必须是boolean或null`,{p0:sfDetailP06}))(sfCopyParameter(label))); return value }
function numberValue(value: unknown, label: string | SfProjectCopyFragment, minimum = -1_000_000_000_000, maximum = 1_000_000_000_000): number { if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) fail(((sfDetailP07)=>new SfProjectCopyText("/source_5be81fe11d83040f0ef8d0f7",`${sfDetailP07}数值无效`,{p0:sfDetailP07}))(sfCopyParameter(label))); return value }
function int(value: unknown, label: string | SfProjectCopyFragment, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): number { const parsed = numberValue(value, label, minimum, maximum); if (!Number.isSafeInteger(parsed)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_391589d0eeeac9d5617f7594",`${sfDetailP08}必须是安全整数`,{p0:sfDetailP08}))(sfCopyParameter(label))); return parsed }
function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T { if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP09)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP09}无效`,{p0:sfDetailP09}))(sfCopyParameter(label))); return value as T }
function nullableRef(value: unknown, set: ReadonlySet<string>, label: string | SfProjectCopyFragment): string | null { if (value === null) return null; return ref(value, set, label) }
function ref(value: unknown, set: ReadonlySet<string>, label: string | SfProjectCopyFragment): string { const parsed = key(value, label); if (!set.has(parsed)) fail(((sfDetailP010,sfDetailP12)=>new SfProjectCopyText("/source_01b546dd498f192dbbbd2e91",`${sfDetailP010}引用不存在:${sfDetailP12}`,{p0:sfDetailP010,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(parsed))); return parsed }
function scalar(value: unknown, label: string | SfProjectCopyFragment): string | number | boolean | null { if (value == null || typeof value === 'boolean') return value as boolean | null; if (typeof value === 'number') return numberValue(value, label); if (typeof value === 'string' && value.length <= 1000) return value.normalize('NFC'); fail(((sfDetailP011)=>new SfProjectCopyText("/source_20867ed5dcbb55cea6b35a8d",`${sfDetailP011}必须是JSON标量`,{p0:sfDetailP011}))(sfCopyParameter(label))) }

function references(modules: TextOpenWorldParsedModulesV1) {
  const set = (items: Array<{ key: string }>) => new Set(items.map(item => item.key))
  return {
    items: set(modules.items.items), skills: set(modules.progression.skills), statuses: set(modules.progression.statuses), recipes: set(modules.crafting.recipes),
    quests: set(modules.quests.quests), questStages: set(modules.quests.stages), objectives: set(modules.quests.objectives),
    locations: set(modules.world.locations), travelPoints: set(modules.world.fastTravelPoints),
    respawnPoints: set(modules.world.fastTravelPoints.filter(point => point.canRespawn)), edges: set(modules.world.edges),
    factions: set(modules.actors.factions), actors: set(modules.actors.actors), regions: set(modules.world.regions),
    encounters: set(modules.combat.encounters), knowledge: set(modules.knowledge.entries), endings: set(modules.narrative.endings), rewards: set(modules.items.rewardContracts), vendors: set(modules.economy.vendors),
    rumors: set(modules.knowledge.rumors), achievements: set(modules.knowledge.achievements), weather: set(modules['time-weather'].weather),
    questStageOwner: new Map(modules.quests.stages.map(item => [item.key, item.questKey])),
    actorLifecycle: modules.actions.version >= 7, actionEvidence: modules.actions.version >= 20,
  }
}

function parseDefinition(value: unknown, refs: Refs, label: string | SfProjectCopyFragment): TextOpenWorldEffectDefinitionV1 {
  const definition = row(value, label); exact(definition, ['key', 'operation', 'payload'], label)
  const effectKey = key(definition.key, sfCopyPath(["",".key"],[sfCopyParameter(label)])); const operation = typeof definition.operation === 'string' ? definition.operation : fail(((sfDetailP012)=>new SfProjectCopyText("/source_11b2eb88f1e4d290ac307440",`${sfDetailP012}.operation无效`,{p0:sfDetailP012}))(sfCopyParameter(label))); const payload = row(definition.payload, sfCopyPath(["",".payload"],[sfCopyParameter(label)]))
  if (operation === 'change-player-resource') { exact(payload, ['resource', 'amount'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { resource: enumValue(payload.resource, ['health', 'skill-resource'], sfCopyPath(["",".resource"],[sfCopyParameter(label)])), amount: numberValue(payload.amount, sfCopyPath(["",".amount"],[sfCopyParameter(label)])) } } }
  if (operation === 'grant-experience') { exact(payload, ['amount'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { amount: int(payload.amount, sfCopyPath(["",".amount"],[sfCopyParameter(label)]), 1) } } }
  if (operation === 'apply-status' || operation === 'remove-status') { exact(payload, ['statusKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { statusKey: ref(payload.statusKey, refs.statuses, sfCopyPath(["",".statusKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'grant-item') {
    const ifAbsent = Object.prototype.hasOwnProperty.call(payload, 'ifAbsent')
    exact(payload, ['itemKey', 'quantity', ...(ifAbsent ? ['ifAbsent'] : [])], sfCopyPath(["",".payload"],[sfCopyParameter(label)]))
    if (ifAbsent && payload.ifAbsent !== true) fail(((sfDetailP013)=>new SfProjectCopyText("/source_99427a03cc1c8de9346d15b4",`${sfDetailP013}.ifAbsent只能显式为true`,{p0:sfDetailP013}))(sfCopyParameter(label)))
    return { key: effectKey, operation, payload: {
      itemKey: ref(payload.itemKey, refs.items, sfCopyPath(["",".itemKey"],[sfCopyParameter(label)])),
      quantity: int(payload.quantity, sfCopyPath(["",".quantity"],[sfCopyParameter(label)]), 1, ifAbsent ? 1 : 1_000_000),
      ...(ifAbsent ? { ifAbsent: true as const } : {}),
    } }
  }
  if (operation === 'remove-item') { exact(payload, ['itemKey', 'quantity', 'reason'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { itemKey: ref(payload.itemKey, refs.items, sfCopyPath(["",".itemKey"],[sfCopyParameter(label)])), quantity: int(payload.quantity, sfCopyPath(["",".quantity"],[sfCopyParameter(label)]), 1, 1_000_000), reason: enumValue(payload.reason, ['consume', 'drop', 'sell', 'craft', 'fulfillment'], sfCopyPath(["",".reason"],[sfCopyParameter(label)])) } } }
  if (operation === 'equip-item' || operation === 'unequip-item') { exact(payload, ['itemKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { itemKey: ref(payload.itemKey, refs.items, sfCopyPath(["",".itemKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'learn-skill') {
    const guarded = Object.prototype.hasOwnProperty.call(payload, 'ifUnknown')
    exact(payload, ['skillKey', ...(guarded ? ['ifUnknown'] : [])], sfCopyPath(["",".payload"],[sfCopyParameter(label)]))
    if (guarded && (!refs.actionEvidence || payload.ifUnknown !== true)) fail(new SfProjectCopyText("/source_2cb8534708a157ca0088e9e8",'重复技能保留需要新版合同'))
    return { key: effectKey, operation, payload: { skillKey: ref(payload.skillKey, refs.skills, sfCopyPath(["",".skillKey"],[sfCopyParameter(label)])), ...(guarded ? { ifUnknown: true as const } : {}) } }
  }
  if (operation === 'learn-recipe') { exact(payload, ['recipeKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { recipeKey: ref(payload.recipeKey, refs.recipes, sfCopyPath(["",".recipeKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'change-currency') { exact(payload, ['amount'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { amount: int(payload.amount, sfCopyPath(["",".amount"],[sfCopyParameter(label)]), -1_000_000_000, 1_000_000_000) } } }
  if (operation === 'transition-quest') {
    exact(payload, ['questKey', 'status', 'stageKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); const questKey = ref(payload.questKey, refs.quests, sfCopyPath(["",".questKey"],[sfCopyParameter(label)])); const stageKey = nullableRef(payload.stageKey, refs.questStages, sfCopyPath(["",".stageKey"],[sfCopyParameter(label)]))
    if (stageKey && refs.questStageOwner.get(stageKey) !== questKey) fail(((sfDetailP014)=>new SfProjectCopyText("/source_6ee81173b1fd56745f2d45b4",`${sfDetailP014}.stageKey不属于questKey`,{p0:sfDetailP014}))(sfCopyParameter(label)))
    return { key: effectKey, operation, payload: { questKey, status: enumValue(payload.status, QUEST_STATUSES, sfCopyPath(["",".status"],[sfCopyParameter(label)])), stageKey } }
  }
  if (operation === 'complete-objective') { exact(payload, ['objectiveKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { objectiveKey: ref(payload.objectiveKey, refs.objectives, sfCopyPath(["",".objectiveKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'claim-quest-reward') { exact(payload, ['questKey', 'rewardKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { questKey: ref(payload.questKey, refs.quests, sfCopyPath(["",".questKey"],[sfCopyParameter(label)])), rewardKey: ref(payload.rewardKey, refs.rewards, sfCopyPath(["",".rewardKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'track-quest' || operation === 'untrack-quest') { exact(payload, ['slot'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { slot: enumValue(payload.slot, ['primary', 'pinned'], sfCopyPath(["",".slot"],[sfCopyParameter(label)])) } } }
  if (operation === 'change-morality') { exact(payload, ['amount'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { amount: numberValue(payload.amount, sfCopyPath(["",".amount"],[sfCopyParameter(label)])) } } }
  if (operation === 'change-faction-affinity') { exact(payload, ['factionKey', 'amount'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { factionKey: ref(payload.factionKey, refs.factions, sfCopyPath(["",".factionKey"],[sfCopyParameter(label)])), amount: numberValue(payload.amount, sfCopyPath(["",".amount"],[sfCopyParameter(label)])) } } }
  if (operation === 'set-story-modifier') { exact(payload, ['actorKey', 'value'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { actorKey: ref(payload.actorKey, refs.actors, sfCopyPath(["",".actorKey"],[sfCopyParameter(label)])), value: numberValue(payload.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) } } }
  if (operation === 'reveal-knowledge') { exact(payload, ['knowledgeKey', 'visibility'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { knowledgeKey: ref(payload.knowledgeKey, refs.knowledge, sfCopyPath(["",".knowledgeKey"],[sfCopyParameter(label)])), visibility: enumValue(payload.visibility, ['rumor', 'known'], sfCopyPath(["",".visibility"],[sfCopyParameter(label)])) } } }
  if (operation === 'reveal-location' || operation === 'enter-location') { exact(payload, ['locationKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { locationKey: ref(payload.locationKey, refs.locations, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'unlock-fast-travel') { exact(payload, ['fastTravelPointKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { fastTravelPointKey: ref(payload.fastTravelPointKey, refs.travelPoints, sfCopyPath(["",".fastTravelPointKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'start-travel') { exact(payload, ['edgeKey', 'destinationLocationKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { edgeKey: ref(payload.edgeKey, refs.edges, sfCopyPath(["",".edgeKey"],[sfCopyParameter(label)])), destinationLocationKey: ref(payload.destinationLocationKey, refs.locations, sfCopyPath(["",".destinationLocationKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'fast-travel') {
    exact(payload, ['timeRatioNumerator', 'timeRatioDenominator', 'minimumMinutes'], sfCopyPath(["",".payload"],[sfCopyParameter(label)]))
    const timeRatioNumerator = int(payload.timeRatioNumerator, sfCopyPath(["",".timeRatioNumerator"],[sfCopyParameter(label)]), 1, 1_000_000)
    const timeRatioDenominator = int(payload.timeRatioDenominator, sfCopyPath(["",".timeRatioDenominator"],[sfCopyParameter(label)]), 1, 1_000_000)
    if (timeRatioNumerator > timeRatioDenominator) fail(((sfDetailP015)=>new SfProjectCopyText("/source_624b215533c2709b417135cf",`${sfDetailP015}耗时比例不能高于普通路线`,{p0:sfDetailP015}))(sfCopyParameter(label)))
    return { key: effectKey, operation, payload: { timeRatioNumerator, timeRatioDenominator, minimumMinutes: int(payload.minimumMinutes, sfCopyPath(["",".minimumMinutes"],[sfCopyParameter(label)]), 1, 1_000_000) } }
  }
  if (operation === 'advance-time') { exact(payload, ['minutes'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { minutes: int(payload.minutes, sfCopyPath(["",".minutes"],[sfCopyParameter(label)]), 1, 1_000_000_000) } } }
  if (operation === 'settle-weather') { exact(payload, [], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: {} } }
  if (operation === 'settle-actor-schedules') { exact(payload, [], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: {} } }
  if (operation === 'start-combat') { exact(payload, ['encounterKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { encounterKey: ref(payload.encounterKey, refs.encounters, sfCopyPath(["",".encounterKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'resolve-combat') { exact(payload, ['encounterKey', 'outcome'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { encounterKey: ref(payload.encounterKey, refs.encounters, sfCopyPath(["",".encounterKey"],[sfCopyParameter(label)])), outcome: enumValue(payload.outcome, ['victory', 'defeat', 'escaped'], sfCopyPath(["",".outcome"],[sfCopyParameter(label)])) } } }
  if (operation === 'initialize-combat') { exact(payload, ['encounterKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { encounterKey: ref(payload.encounterKey, refs.encounters, sfCopyPath(["",".encounterKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'settle-combat-state') { exact(payload, [], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: {} } }
  if (operation === 'perform-combat-action') {
    exact(payload, ['kind', 'skillKey', 'itemKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)]))
    const kind = enumValue(payload.kind, ['basic-attack', 'skill', 'item', 'escape', 'enemy-skill'], sfCopyPath(["",".kind"],[sfCopyParameter(label)]))
    const skillKey = payload.skillKey == null ? null : ref(payload.skillKey, refs.skills, sfCopyPath(["",".skillKey"],[sfCopyParameter(label)]))
    const itemKey = payload.itemKey == null ? null : ref(payload.itemKey, refs.items, sfCopyPath(["",".itemKey"],[sfCopyParameter(label)]))
    if (['basic-attack', 'skill', 'enemy-skill'].includes(kind) !== (skillKey != null) || (kind === 'item') !== (itemKey != null)) fail(((sfDetailP016)=>new SfProjectCopyText("/source_9c1823322c17840d28dee832",`${sfDetailP016}.payload与kind不一致`,{p0:sfDetailP016}))(sfCopyParameter(label)))
    return { key: effectKey, operation, payload: { kind, skillKey, itemKey } }
  }
  if (operation === 'perform-crafting') { exact(payload, ['recipeKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { recipeKey: ref(payload.recipeKey, refs.recipes, sfCopyPath(["",".recipeKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'prove-purchase') {
    if (!refs.actionEvidence) fail(new SfProjectCopyText("/source_2f42607f9c866d800ba6519f",'旧Action模块不能生成购买证据'))
    exact(payload, ['vendorKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)]))
    return { key: effectKey, operation, payload: { vendorKey: ref(payload.vendorKey, refs.vendors, sfCopyPath(["",".vendorKey"],[sfCopyParameter(label)])) } }
  }
  if (operation === 'perform-transaction') { exact(payload, ['kind', 'vendorKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { kind: enumValue(payload.kind, ['buy', 'sell'], sfCopyPath(["",".kind"],[sfCopyParameter(label)])), vendorKey: ref(payload.vendorKey, refs.vendors, sfCopyPath(["",".vendorKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'settle-director') { exact(payload, [], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: {} } }
  if (operation === 'rest') { exact(payload, ['healthRatio', 'skillResourceRatio', 'clearHarmfulStatuses'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { healthRatio: numberValue(payload.healthRatio, sfCopyPath(["",".healthRatio"],[sfCopyParameter(label)]), 0.000001, 1), skillResourceRatio: numberValue(payload.skillResourceRatio, sfCopyPath(["",".skillResourceRatio"],[sfCopyParameter(label)]), 0, 1), clearHarmfulStatuses: bool(payload.clearHarmfulStatuses, sfCopyPath(["",".clearHarmfulStatuses"],[sfCopyParameter(label)])) } } }
  if (operation === 'respawn') { exact(payload, ['fastTravelPointKey', 'healthRatio'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { fastTravelPointKey: ref(payload.fastTravelPointKey, refs.respawnPoints, sfCopyPath(["",".fastTravelPointKey"],[sfCopyParameter(label)])), healthRatio: numberValue(payload.healthRatio, sfCopyPath(["",".healthRatio"],[sfCopyParameter(label)]), 0.000001, 1) } } }
  if (operation === 'change-actor-state') {
    exact(payload, refs.actorLifecycle
      ? ['actorKey', 'alive', 'present', 'locationKey', 'cause']
      : ['actorKey', 'alive', 'present', 'locationKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)]))
    const alive = boolOrNull(payload.alive, sfCopyPath(["",".alive"],[sfCopyParameter(label)])); const present = boolOrNull(payload.present, sfCopyPath(["",".present"],[sfCopyParameter(label)])); const locationKey = nullableRef(payload.locationKey, refs.locations, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)]))
    if (alive == null && present == null && locationKey == null) fail(((sfDetailP017)=>new SfProjectCopyText("/source_db9575ef014a0fa070fa7b62",`${sfDetailP017}至少改变一个Actor字段`,{p0:sfDetailP017}))(sfCopyParameter(label)))
    const cause = refs.actorLifecycle
      ? enumValue(payload.cause, ['player-attack', 'story', 'random-event', 'resolution'], sfCopyPath(["",".cause"],[sfCopyParameter(label)]))
      : 'legacy-system'
    return { key: effectKey, operation, payload: { actorKey: ref(payload.actorKey, refs.actors, sfCopyPath(["",".actorKey"],[sfCopyParameter(label)])), alive, present, locationKey, cause } }
  }
  if (operation === 'change-region-state') { exact(payload, ['regionKey', 'state'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { regionKey: ref(payload.regionKey, refs.regions, sfCopyPath(["",".regionKey"],[sfCopyParameter(label)])), state: text(payload.state, sfCopyPath(["",".state"],[sfCopyParameter(label)])) } } }
  if (operation === 'set-world-flag') { exact(payload, ['flagKey', 'value'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { flagKey: key(payload.flagKey, sfCopyPath(["",".flagKey"],[sfCopyParameter(label)])), value: scalar(payload.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) } } }
  if (operation === 'earn-achievement') { exact(payload, ['achievementKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { achievementKey: ref(payload.achievementKey, refs.achievements, sfCopyPath(["",".achievementKey"],[sfCopyParameter(label)])) } } }
  if (operation === 'unlock-ending' || operation === 'reach-ending') { exact(payload, ['endingKey'], sfCopyPath(["",".payload"],[sfCopyParameter(label)])); return { key: effectKey, operation, payload: { endingKey: ref(payload.endingKey, refs.endings, sfCopyPath(["",".endingKey"],[sfCopyParameter(label)])) } } }
  fail(((sfDetailP018,sfDetailP13)=>new SfProjectCopyText("/source_c04298e568abfce5be65551d",`${sfDetailP018}.operation不在白名单:${sfDetailP13}`,{p0:sfDetailP018,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(operation)))
}

function addUnique(values: string[], value: string) { if (!values.includes(value)) values.push(value) }
function remove(values: string[], value: string) { const index = values.indexOf(value); if (index >= 0) values.splice(index, 1) }
function effectDomains(operation: TextOpenWorldEffectDefinitionV1['operation']): TextOpenWorldEffectImpactDomainV1[] {
  if (operation === 'prove-purchase') return ['world']
  if (operation === 'perform-crafting') return ['inventory', 'time']
  if (operation === 'perform-transaction') return ['inventory', 'economy']
  if (operation === 'settle-director') return ['director', 'quests', 'world', 'knowledge']
  if (operation === 'respawn') return ['combat', 'player', 'map']
  if (operation === 'resolve-combat' || operation === 'settle-combat-state' || operation === 'perform-combat-action') return ['combat', 'player']
  if (['change-player-resource', 'grant-experience', 'apply-status', 'remove-status', 'learn-skill', 'rest'].includes(operation)) return ['player']
  if (['grant-item', 'remove-item', 'equip-item', 'unequip-item', 'learn-recipe', 'change-currency'].includes(operation)) return ['inventory']
  if (['transition-quest', 'complete-objective', 'claim-quest-reward', 'track-quest', 'untrack-quest'].includes(operation)) return ['quests']
  if (operation === 'fast-travel') return ['map', 'time']
  if (['reveal-location', 'unlock-fast-travel', 'enter-location', 'start-travel'].includes(operation)) return ['map']
  if (operation === 'advance-time' || operation === 'settle-weather') return ['time']
  if (operation === 'settle-actor-schedules') return ['actors', 'time']
  if (['change-morality', 'change-faction-affinity', 'set-story-modifier'].includes(operation)) return ['relationships']
  if (operation === 'start-combat' || operation === 'initialize-combat') return ['combat']
  if (operation === 'change-actor-state') return ['actors']
  if (['change-region-state', 'set-world-flag'].includes(operation)) return ['world']
  if (operation === 'reveal-knowledge' || operation === 'earn-achievement') return ['knowledge']
  return ['endings']
}

// Replay keeps the original summary in the signed receipt. Only changes just
// regenerated by the effect engine carry a localizable presentation.
const effectText = new WeakMap<TextOpenWorldEffectChangeV1, SfProjectCopyFragment>()

export function effectSummaryContent(change: TextOpenWorldEffectChangeV1) {
  const value = effectText.get(change)
  return value && String(value) === change.summary ? value : change.summary
}

function record(changes: TextOpenWorldEffectChangeV1[], effect: TextOpenWorldEffectDefinitionV1, summary: string | SfProjectCopyFragment, before: unknown, after: unknown) {
  const change = {
    effectKey: effect.key, domain: effectDomains(effect.operation)[0], operation: effect.operation,
    summary: String(summary), before: structuredClone(before), after: structuredClone(after),
  }
  if (typeof summary !== 'string') effectText.set(change, summary)
  changes.push(change)
}

function assertUniqueKnown(values: string[], known: ReadonlySet<string>, label: string | SfProjectCopyFragment) {
  if (new Set(values).size !== values.length) fail(((sfDetailP019)=>new SfProjectCopyText("/source_7f039c11a031e6ab37de339b",`${sfDetailP019}不能重复`,{p0:sfDetailP019}))(sfCopyParameter(label)))
  values.forEach(value => { if (!known.has(value)) fail(((sfDetailP020,sfDetailP14)=>new SfProjectCopyText("/source_01b546dd498f192dbbbd2e91",`${sfDetailP020}引用不存在:${sfDetailP14}`,{p0:sfDetailP020,p1:sfDetailP14}))(sfCopyParameter(label),sfCopyParameter(value))) })
}

export function validateTextOpenWorldEffectStateV1(state: TextOpenWorldEffectStateV1, modules: TextOpenWorldParsedModulesV1) {
  if (state.version !== 1) fail(new SfProjectCopyText("/source_a332ed20fa97b9245290f59a",'EffectState版本无效'))
  const refs = references(modules)
  const maxLevel = modules.progression.rules.maximumLevel
  int(state.player.level, 'player.level', 1, maxLevel); int(state.player.experience, 'player.experience'); numberValue(state.player.health, 'player.health', 0, state.player.maximumHealth); numberValue(state.player.maximumHealth, 'player.maximumHealth', 1); numberValue(state.player.skillResource, 'player.skillResource', 0, state.player.maximumSkillResource); numberValue(state.player.maximumSkillResource, 'player.maximumSkillResource', 0)
  Object.values(state.player.attributes).forEach(value => numberValue(value, new SfProjectCopyText("/source_8ea9d5e098df459399308fce",'player attribute'), 0))
  const maximumExperience = modules.progression.levels[maxLevel - 1].cumulativeExperience
  if (state.player.experience > maximumExperience) fail(new SfProjectCopyText("/source_712aad2a661637cd81fc9aff",'player.experience超过最高等级阈值'))
  const expectedLevel = levelForTextOpenWorldExperienceV1(modules, state.player.experience)
  if (state.player.level !== expectedLevel) fail(new SfProjectCopyText("/source_dee59dbac580f7bad4172b55",'player.level与经验阈值不一致'))
  const expectedAttributes = structuredClone(modules.actors.player.build.attributes)
  for (let level = modules.actors.player.build.initialLevel + 1; level <= state.player.level; level += 1) {
    const growth = modules.progression.levels[level - 1].attributeGrowth
    expectedAttributes.power += growth.power; expectedAttributes.vitality += growth.vitality; expectedAttributes.agility += growth.agility
  }
  if (canonicalProductProductionJsonV2(state.player.attributes) !== canonicalProductProductionJsonV2(expectedAttributes)) fail(new SfProjectCopyText("/source_ec5398dfde8ebe9e5b4b230f",'player.attributes与自动成长曲线不一致'))
  const derivedStats = deriveTextOpenWorldPlayerStatsFromModulesV1({
    modules, level: state.player.level, attributes: state.player.attributes,
    equippedItemKeyBySlot: deriveTextOpenWorldEquippedItemKeysV1(modules, state.inventory),
  })
  if (state.player.maximumHealth !== derivedStats.maximumHealth || state.player.maximumSkillResource !== derivedStats.maximumSkillResource) fail(new SfProjectCopyText("/source_e6c6a2e59f2b626602a2cd18",'player资源上限与Release公式不一致'))
  assertUniqueKnown(state.player.learnedSkillKeys, refs.skills, 'player.learnedSkillKeys')
  assertUniqueKnown(state.player.statusKeys, refs.statuses, 'player.statusKeys')
  for (const [itemKey, value] of Object.entries(state.inventory.stackQuantities)) {
    ref(itemKey, refs.items, new SfProjectCopyText("/source_73de2ff9916c0f008455f12d",'inventory stack itemKey')); const definition = modules.items.items.find(item => item.key === itemKey)!
    if (definition.stackPolicy !== 'stacked') fail(((sfDetailP021)=>new SfProjectCopyText("/source_260da25d9a9ff001299169a8",`实例物品不能进入stackQuantities:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(itemKey)))
    int(value, new SfProjectCopyText("/source_c5ddebdb6e398c55287514d6",'inventory stack quantity'), 1, definition.maximumStack!)
  }
  const instanceCountByItemKey: Record<string, number> = {}
  for (const [instanceId, rawInstance] of Object.entries(state.inventory.itemInstances)) {
    if (!/^instance\.[A-Za-z0-9][A-Za-z0-9._:-]{0,259}$/.test(instanceId)) fail(((sfDetailP022)=>new SfProjectCopyText("/source_d742ba668c13d91558429985",`物品实例ID无效:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(instanceId)))
    const instance = row(rawInstance, `itemInstances.${instanceId}`); exact(instance, ['itemKey', 'acquiredByClaimKey', 'stateTags'], `itemInstances.${instanceId}`)
    const itemKey = ref(instance.itemKey, refs.items, `itemInstances.${instanceId}.itemKey`)
    const definition = modules.items.items.find(item => item.key === itemKey)!
    if (definition.stackPolicy !== 'instanced') fail(((sfDetailP023)=>new SfProjectCopyText("/source_cff716910df1c1be70233699",`堆叠物品不能进入itemInstances:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(itemKey)))
    key(instance.acquiredByClaimKey, `itemInstances.${instanceId}.acquiredByClaimKey`, CLAIM_KEY)
    const stateTags = Array.isArray(instance.stateTags) ? instance.stateTags.map(tag => key(tag, `itemInstances.${instanceId}.stateTag`)) : fail(((sfDetailP024)=>new SfProjectCopyText("/source_567c533a6e6fae48daac5dc5",`itemInstances.${sfDetailP024}.stateTags无效`,{p0:sfDetailP024}))(sfCopyParameter(instanceId)))
    if (new Set(stateTags).size !== stateTags.length) fail(((sfDetailP025)=>new SfProjectCopyText("/source_d92a8882484b2652f533f824",`itemInstances.${sfDetailP025}.stateTags不能重复`,{p0:sfDetailP025}))(sfCopyParameter(instanceId)))
    instanceCountByItemKey[itemKey] = (instanceCountByItemKey[itemKey] ?? 0) + 1
  }
  for (const item of modules.items.items) if (item.unique && (instanceCountByItemKey[item.key] ?? 0) > 1) fail(((sfDetailP026)=>new SfProjectCopyText("/source_8c22be3a9b9bc4a4d6b43e06",`唯一物品重复持有:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(item.key)))
  const equippedInstanceIds = Object.values(state.inventory.equippedItemInstanceIdBySlot).filter((value): value is string => value != null)
  if (new Set(equippedInstanceIds).size !== equippedInstanceIds.length) fail(new SfProjectCopyText("/source_064e32eca2a00f4ce0ae892f",'同一物品实例不能占据多个装备位'))
  for (const [slot, instanceId] of Object.entries(state.inventory.equippedItemInstanceIdBySlot)) {
    if (!['weapon', 'armor', 'accessory'].includes(slot)) fail(((sfDetailP027)=>new SfProjectCopyText("/source_0ad6fc374f29c1e84b9c1e4c",`未知装备位:${sfDetailP027}`,{p0:sfDetailP027}))(sfCopyParameter(slot)))
    if (instanceId == null) continue
    const instance = state.inventory.itemInstances[instanceId]
    const definition = instance && modules.items.items.find(candidate => candidate.key === instance.itemKey)
    if (!definition || definition.kind !== 'equipment' || definition.equipmentSlotKey !== slot) fail(((sfDetailP028)=>new SfProjectCopyText("/source_3420fe56cf5eca9b6ce146ce",`装备状态无效:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(slot)))
  }
  assertUniqueKnown(state.inventory.knownRecipeKeys, refs.recipes, 'inventory.knownRecipeKeys')
  int(state.inventory.currency, 'inventory.currency', 0, 1_000_000_000)
  const economyState = row(state.economy, 'economy')
  exact(economyState, ['limitedStockQuantitiesByVendorKey'], 'economy')
  const limitedStockByVendor = row(state.economy.limitedStockQuantitiesByVendorKey, 'economy.limitedStockQuantitiesByVendorKey')
  if (canonicalProductProductionJsonV2(Object.keys(limitedStockByVendor).sort()) !== canonicalProductProductionJsonV2(modules.economy.vendors.map(vendor => vendor.key).sort())) fail(new SfProjectCopyText("/source_2ea5877432cb1bd361617e75",'有限库存状态必须覆盖全部商店'))
  modules.economy.vendors.forEach(vendor => {
    const vendorStock = row(limitedStockByVendor[vendor.key], `economy.${vendor.key}`)
    const requiredFiniteKeys = vendor.inventoryEntries.filter(entry => entry.stockPolicy === 'limited').map(entry => entry.itemKey)
    requiredFiniteKeys.forEach(itemKey => {
      if (!Object.prototype.hasOwnProperty.call(vendorStock, itemKey)) fail(((sfDetailP029,sfDetailP15)=>new SfProjectCopyText("/source_b17d12dad38643eef3752da8",`商店有限库存状态缺失:${sfDetailP029}:${sfDetailP15}`,{p0:sfDetailP029,p1:sfDetailP15}))(sfCopyParameter(vendor.key),sfCopyParameter(itemKey)))
    })
    for (const [itemKey, quantity] of Object.entries(vendorStock)) {
      ref(itemKey, refs.items, `economy.${vendor.key}.itemKey`)
      int(quantity, `economy.${vendor.key}.${itemKey}`, 0, 1_000_000)
      const item = modules.items.items.find(candidate => candidate.key === itemKey)!
      const entry = vendor.inventoryEntries.find(candidate => candidate.itemKey === itemKey)
      if (entry?.stockPolicy === 'unlimited') fail(((sfDetailP030,sfDetailP16)=>new SfProjectCopyText("/source_e115ee59552a14f286f0c0c7",`无限供应商品不能写入有限库存状态:${sfDetailP030}:${sfDetailP16}`,{p0:sfDetailP030,p1:sfDetailP16}))(sfCopyParameter(vendor.key),sfCopyParameter(itemKey)))
      if (!entry && (!item.sellable || item.critical || item.kind === 'quest' || !vendor.sellCategories.includes(item.kind as never))) fail(((sfDetailP031,sfDetailP17)=>new SfProjectCopyText("/source_c32e60622a4f4b4865933c59",`商店运行库存包含不可收购物品:${sfDetailP031}:${sfDetailP17}`,{p0:sfDetailP031,p1:sfDetailP17}))(sfCopyParameter(vendor.key),sfCopyParameter(itemKey)))
    }
  })
  const directorState = row(state.director, 'director')
  exact(directorState, ['drawCount', 'generatedQuestInstanceCount', 'revealedQuestInstanceKeys', 'activeQuestInstanceKeys', 'recentFingerprints', 'lastDrawWorldMinuteByRegionKey', 'highIntensityStreak', 'lastResolvedWorldMinuteBySourceKey', 'lastRegionSettlementWorldMinuteByRegionKey', 'history'], 'director')
  int(state.director.drawCount, 'director.drawCount')
  int(state.director.generatedQuestInstanceCount, 'director.generatedQuestInstanceCount', 0, modules.director.rules.maximumQuestInstances)
  if (state.director.revealedQuestInstanceKeys.length > modules.director.rules.globalMaximumRevealed
    || state.director.activeQuestInstanceKeys.length > modules.director.rules.globalMaximumActive
    || state.director.highIntensityStreak > modules.director.rules.highIntensityStreakLimit
    || state.director.history.length > modules.director.rules.historyLimit) fail(new SfProjectCopyText("/source_0becef94c256c9f6dbb6e72e",'Director运行状态超过Release预算'))
  const directorSourceKeys = new Set([...modules.director.templates.map(item => item.key), ...modules.director.randomEvents.map(item => item.key), ...modules.director.decks.flatMap(item => item.questKeys)])
  state.director.recentFingerprints.forEach((item, index) => {
    exact(row(item, `director.recentFingerprints[${index}]`), ['fingerprint', 'worldMinute'], `director.recentFingerprints[${index}]`)
    key(item.fingerprint, `director.recentFingerprints[${index}].fingerprint`); int(item.worldMinute, `director.recentFingerprints[${index}].worldMinute`, 0, state.time.worldMinute)
  })
  for (const [regionKey, minute] of Object.entries(state.director.lastDrawWorldMinuteByRegionKey)) { ref(regionKey, refs.regions, new SfProjectCopyText("/source_7a2558f30f8032256673c337",'director lastDraw region')); int(minute, `director.lastDraw.${regionKey}`, 0, state.time.worldMinute) }
  for (const [sourceKey, minute] of Object.entries(state.director.lastResolvedWorldMinuteBySourceKey)) { if (!directorSourceKeys.has(sourceKey)) fail(((sfDetailP032)=>new SfProjectCopyText("/source_74390db178199fd90187eb87",`未知Director来源:${sfDetailP032}`,{p0:sfDetailP032}))(sfCopyParameter(sourceKey))); int(minute, `director.lastResolved.${sourceKey}`, 0, state.time.worldMinute) }
  if (canonicalProductProductionJsonV2(Object.keys(state.director.lastRegionSettlementWorldMinuteByRegionKey).sort()) !== canonicalProductProductionJsonV2(modules.world.regions.map(region => region.key).sort())) fail(new SfProjectCopyText("/source_808b72ea465926248b23dc52",'Director地区结算游标必须覆盖全部地区'))
  for (const [regionKey, minute] of Object.entries(state.director.lastRegionSettlementWorldMinuteByRegionKey)) { ref(regionKey, refs.regions, new SfProjectCopyText("/source_1049302a553032fbf7c49eaf",'director settlement region')); int(minute, `director.lastRegionSettlement.${regionKey}`, 0, state.time.worldMinute) }
  state.director.history.forEach((item, index) => {
    exact(row(item, `director.history[${index}]`), ['drawNumber', 'worldMinute', 'regionKey', 'trigger', 'outcomeKind', 'sourceKey', 'questInstanceKey', 'variantTextKey', 'fingerprint', 'intensity'], `director.history[${index}]`)
    int(item.drawNumber, `director.history[${index}].drawNumber`, 1, state.director.drawCount)
    int(item.worldMinute, `director.history[${index}].worldMinute`, 0, state.time.worldMinute)
    ref(item.regionKey, refs.regions, `director.history[${index}].regionKey`)
    enumValue(item.trigger, ['arrival', 'explore', 'talk', 'rest', 'quest-complete', 'time-batch', 'activity'], `director.history[${index}].trigger`)
    enumValue(item.outcomeKind, ['blank', 'fixed-quest', 'template-quest', 'random-event'], `director.history[${index}].outcomeKind`)
    if (item.sourceKey != null && !directorSourceKeys.has(item.sourceKey)) fail(((sfDetailP033)=>new SfProjectCopyText("/source_243db920a89cc7ce848d415a",`Director历史来源不存在:${sfDetailP033}`,{p0:sfDetailP033}))(sfCopyParameter(item.sourceKey)))
    if (item.questInstanceKey != null && !state.quests.instancesByKey[item.questInstanceKey]) fail(((sfDetailP034)=>new SfProjectCopyText("/source_33358691bee65e8f9b947d1e",`Director历史任务实例不存在:${sfDetailP034}`,{p0:sfDetailP034}))(sfCopyParameter(item.questInstanceKey)))
    if (item.variantTextKey != null) key(item.variantTextKey, `director.history[${index}].variantTextKey`)
    if (item.fingerprint != null) key(item.fingerprint, `director.history[${index}].fingerprint`)
    int(item.intensity, `director.history[${index}].intensity`, 0, 10)
    if (index > 0 && state.director.history[index - 1].drawNumber >= item.drawNumber) fail(new SfProjectCopyText("/source_895679d3d8af2e35dc7b3fff",'Director历史drawNumber必须递增'))
  })
  const questState = row(state.quests, 'quests'); exact(questState, ['instancesByKey', 'resultTags', 'tracking'], 'quests')
  const releaseInstanceCountByDefinition = new Map<string, number>()
  const sourceRefs = new Set<string>()
  const questInstances = row(state.quests.instancesByKey, 'quests.instancesByKey')
  for (const [instanceKey, rawInstance] of Object.entries(questInstances)) {
    const instance = row(rawInstance, `quests.instancesByKey.${instanceKey}`)
    exact(instance, ['instanceKey', 'definitionKey', 'sourceKind', 'sourceInstanceKey', 'sourceContentHash', 'status', 'currentStageKey', 'objectiveStatusByKey', 'createdAtWorldMinute', 'offeredAtWorldMinute', 'acceptedAtWorldMinute', 'deadlineWorldMinute', 'terminalAtWorldMinute', 'rewardClaimKey', 'resultTag'], `quests.instancesByKey.${instanceKey}`)
    if (instance.instanceKey !== instanceKey) fail(((sfDetailP035)=>new SfProjectCopyText("/source_02b657af3d9674ce7a4551a4",`任务实例记录键与instanceKey不一致:${sfDetailP035}`,{p0:sfDetailP035}))(sfCopyParameter(instanceKey)))
    const definitionKey = ref(instance.definitionKey, refs.quests, `quests.${instanceKey}.definitionKey`)
    const definition = modules.quests.quests.find(candidate => candidate.key === definitionKey)!
    const sourceKind = enumValue(instance.sourceKind, ['release', 'director'], `quests.${instanceKey}.sourceKind`)
    const sourceInstanceKey = key(instance.sourceInstanceKey, `quests.${instanceKey}.sourceInstanceKey`, /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/)
    if (createTextOpenWorldQuestInstanceKeyV1({ definitionKey, sourceKind, sourceInstanceKey }) !== instanceKey) fail(((sfDetailP036)=>new SfProjectCopyText("/source_0200b95192298fa73b4f8ef7",`任务实例ID不是稳定派生值:${sfDetailP036}`,{p0:sfDetailP036}))(sfCopyParameter(instanceKey)))
    const sourceRef = sourceKind === 'release' ? `${sourceKind}:${definitionKey}:${sourceInstanceKey}` : `${sourceKind}:${sourceInstanceKey}`
    if (sourceRefs.has(sourceRef)) fail(((sfDetailP037)=>new SfProjectCopyText("/source_cd9b28223a3a3219f911cea3",`任务实例来源重复:${sfDetailP037}`,{p0:sfDetailP037}))(sfCopyParameter(sourceRef)))
    sourceRefs.add(sourceRef)
    if (typeof instance.sourceContentHash !== 'string' || !isSha256Hash(instance.sourceContentHash)) fail(((sfDetailP038)=>new SfProjectCopyText("/source_15832da8c55424098fc7cfd4",`quests.${sfDetailP038}.sourceContentHash无效`,{p0:sfDetailP038}))(sfCopyParameter(instanceKey)))
    if (sourceKind === 'release') {
      if (definition.instantiationPolicy !== 'session-start' || sourceInstanceKey !== 'session-start') fail(((sfDetailP039)=>new SfProjectCopyText("/source_602011cf47d1fe7409638117",`Release任务实例来源无效:${sfDetailP039}`,{p0:sfDetailP039}))(sfCopyParameter(instanceKey)))
      releaseInstanceCountByDefinition.set(definitionKey, (releaseInstanceCountByDefinition.get(definitionKey) ?? 0) + 1)
    } else if (definition.type !== 'template' || definition.instantiationPolicy !== 'director') fail(((sfDetailP040)=>new SfProjectCopyText("/source_7fa2bfdce914b9bbcd0da57c",`Director只能实例化模板任务:${sfDetailP040}`,{p0:sfDetailP040}))(sfCopyParameter(instanceKey)))
    const status = enumValue(instance.status, QUEST_STATUSES, `quests.${instanceKey}.status`)
    const currentStageKey = instance.currentStageKey == null ? null : ref(instance.currentStageKey, refs.questStages, `quests.${instanceKey}.currentStageKey`)
    if (currentStageKey && refs.questStageOwner.get(currentStageKey) !== definitionKey) fail(((sfDetailP041)=>new SfProjectCopyText("/source_69c6f8138c793da5be0dc43b",`任务实例Stage归属无效:${sfDetailP041}`,{p0:sfDetailP041}))(sfCopyParameter(instanceKey)))
    const objectiveStates = row(instance.objectiveStatusByKey, `quests.${instanceKey}.objectiveStatusByKey`)
    const expectedObjectiveKeys = definition.stageKeys.flatMap(stageKey => modules.quests.stages.find(stage => stage.key === stageKey)!.objectiveKeys)
    if (canonicalProductProductionJsonV2(Object.keys(objectiveStates).sort()) !== canonicalProductProductionJsonV2([...expectedObjectiveKeys].sort())) fail(((sfDetailP042)=>new SfProjectCopyText("/source_5bc77516b53a82ca50b374f9",`任务实例Objective闭集不一致:${sfDetailP042}`,{p0:sfDetailP042}))(sfCopyParameter(instanceKey)))
    for (const [objectiveKey, objectiveStatus] of Object.entries(objectiveStates)) enumValue(objectiveStatus, ['inactive', 'active', 'completed', 'failed'], `quests.${instanceKey}.objective:${objectiveKey}`)
    const orderedStages = definition.stageKeys.map(stageKey => modules.quests.stages.find(stage => stage.key === stageKey)!).sort((left, right) => left.order - right.order)
    const currentStageIndex = currentStageKey == null ? -1 : orderedStages.findIndex(stage => stage.key === currentStageKey)
    if (currentStageKey != null && currentStageIndex < 0) fail(((sfDetailP043)=>new SfProjectCopyText("/source_79534f54d1a683872476631f",`任务实例currentStage不属于定义:${sfDetailP043}`,{p0:sfDetailP043}))(sfCopyParameter(instanceKey)))
    if (['locked', 'available', 'revealed', 'accepted'].includes(status)
      && Object.values(objectiveStates).some(objectiveStatus => objectiveStatus !== 'inactive')) fail(((sfDetailP044)=>new SfProjectCopyText("/source_0fcaa5f2e02db8bea1c984d0",`未激活任务的Objective必须全部inactive:${sfDetailP044}`,{p0:sfDetailP044}))(sfCopyParameter(instanceKey)))
    orderedStages.forEach((stage, stageIndex) => {
      stage.objectiveKeys.forEach(objectiveKey => {
        const objectiveStatus = objectiveStates[objectiveKey]
        if (currentStageIndex >= 0 && stageIndex > currentStageIndex && objectiveStatus !== 'inactive') fail(((sfDetailP045,sfDetailP18)=>new SfProjectCopyText("/source_a848d3fa9d0124f803bf3032",`未来Stage的Objective必须inactive:${sfDetailP045}:${sfDetailP18}`,{p0:sfDetailP045,p1:sfDetailP18}))(sfCopyParameter(instanceKey),sfCopyParameter(objectiveKey)))
        if (['active', 'suspended'].includes(status) && stageIndex === currentStageIndex && objectiveStatus === 'inactive') fail(((sfDetailP046,sfDetailP19)=>new SfProjectCopyText("/source_add2c7c37feafd6cc88c69bf",`当前Stage的Objective不能inactive:${sfDetailP046}:${sfDetailP19}`,{p0:sfDetailP046,p1:sfDetailP19}))(sfCopyParameter(instanceKey),sfCopyParameter(objectiveKey)))
        if (currentStageIndex >= 0 && stageIndex < currentStageIndex && !['completed', 'failed'].includes(String(objectiveStatus))) fail(((sfDetailP047,sfDetailP110)=>new SfProjectCopyText("/source_fc9da1af7a9fa96dd9ec52fb",`已通过Stage的Objective必须终结:${sfDetailP047}:${sfDetailP110}`,{p0:sfDetailP047,p1:sfDetailP110}))(sfCopyParameter(instanceKey),sfCopyParameter(objectiveKey)))
      })
    })
    if (status === 'completed') {
      if (currentStageIndex !== orderedStages.length - 1) fail(((sfDetailP048)=>new SfProjectCopyText("/source_c8ff9589ca6f85f7094482ab",`completed任务必须停在最终Stage:${sfDetailP048}`,{p0:sfDetailP048}))(sfCopyParameter(instanceKey)))
      const required = orderedStages[currentStageIndex].objectiveKeys.filter(objectiveKey => !modules.quests.objectives.find(objective => objective.key === objectiveKey)!.optional)
      if (required.some(objectiveKey => objectiveStates[objectiveKey] !== 'completed')) fail(((sfDetailP049)=>new SfProjectCopyText("/source_619b6e0fe5535224af8ce475",`completed任务仍有未完成必需Objective:${sfDetailP049}`,{p0:sfDetailP049}))(sfCopyParameter(instanceKey)))
    }
    const createdAt = int(instance.createdAtWorldMinute, `quests.${instanceKey}.createdAtWorldMinute`)
    const nullableMinute = (value: unknown, label: string) => value == null ? null : int(value, label)
    const offeredAt = nullableMinute(instance.offeredAtWorldMinute, `quests.${instanceKey}.offeredAtWorldMinute`)
    const acceptedAt = nullableMinute(instance.acceptedAtWorldMinute, `quests.${instanceKey}.acceptedAtWorldMinute`)
    const deadline = nullableMinute(instance.deadlineWorldMinute, `quests.${instanceKey}.deadlineWorldMinute`)
    const terminalAt = nullableMinute(instance.terminalAtWorldMinute, `quests.${instanceKey}.terminalAtWorldMinute`)
    if ([offeredAt, acceptedAt, terminalAt].some(value => value != null && (value < createdAt || value > state.time.worldMinute))) fail(((sfDetailP050)=>new SfProjectCopyText("/source_a844d11fd617ecdf1b471a40",`任务实例时间顺序无效:${sfDetailP050}`,{p0:sfDetailP050}))(sfCopyParameter(instanceKey)))
    if (deadline != null && deadline < createdAt) fail(((sfDetailP051)=>new SfProjectCopyText("/source_a055156bcfb38560e11397e3",`任务实例deadline早于创建时间:${sfDetailP051}`,{p0:sfDetailP051}))(sfCopyParameter(instanceKey)))
    if (['locked', 'available'].includes(status) && offeredAt != null) fail(((sfDetailP052,sfDetailP111)=>new SfProjectCopyText("/source_9df35fe66c92035b64075999",`${sfDetailP052}任务不能已有offeredAt:${sfDetailP111}`,{p0:sfDetailP052,p1:sfDetailP111}))(sfCopyParameter(status),sfCopyParameter(instanceKey)))
    if (['revealed', 'accepted', 'active', 'suspended'].includes(status) && offeredAt == null) fail(((sfDetailP053,sfDetailP112)=>new SfProjectCopyText("/source_d9546c8271a5987a5174c9f5",`${sfDetailP053}任务缺少offeredAt:${sfDetailP112}`,{p0:sfDetailP053,p1:sfDetailP112}))(sfCopyParameter(status),sfCopyParameter(instanceKey)))
    if (['accepted', 'active', 'suspended'].includes(status) && acceptedAt == null) fail(((sfDetailP054,sfDetailP113)=>new SfProjectCopyText("/source_6bdd1f0fc662c38391a731ad",`${sfDetailP054}任务缺少acceptedAt:${sfDetailP113}`,{p0:sfDetailP054,p1:sfDetailP113}))(sfCopyParameter(status),sfCopyParameter(instanceKey)))
    if (['active', 'suspended'].includes(status) && currentStageKey == null) fail(((sfDetailP055,sfDetailP114)=>new SfProjectCopyText("/source_6b9d5aebf569977a49aa0aa3",`${sfDetailP055}任务缺少Stage:${sfDetailP114}`,{p0:sfDetailP055,p1:sfDetailP114}))(sfCopyParameter(status),sfCopyParameter(instanceKey)))
    if (['locked', 'available', 'revealed'].includes(status) && acceptedAt != null) fail(((sfDetailP056,sfDetailP115)=>new SfProjectCopyText("/source_08e3f95fb2ba2a8750c27f25",`${sfDetailP056}任务不能已有acceptedAt:${sfDetailP115}`,{p0:sfDetailP056,p1:sfDetailP115}))(sfCopyParameter(status),sfCopyParameter(instanceKey)))
    if (['locked', 'available', 'revealed', 'accepted'].includes(status) && currentStageKey != null) fail(((sfDetailP057,sfDetailP116)=>new SfProjectCopyText("/source_9cab0697fa027923f0d85cda",`${sfDetailP057}任务不能已有Stage:${sfDetailP116}`,{p0:sfDetailP057,p1:sfDetailP116}))(sfCopyParameter(status),sfCopyParameter(instanceKey)))
    if (!['completed', 'failed', 'expired', 'abandoned', 'withdrawn'].includes(status) && terminalAt != null) fail(((sfDetailP058)=>new SfProjectCopyText("/source_2b2567a520576f359924bb44",`非终态任务不能已有terminalAt:${sfDetailP058}`,{p0:sfDetailP058}))(sfCopyParameter(instanceKey)))
    if (['completed', 'failed', 'expired', 'abandoned', 'withdrawn'].includes(status) && terminalAt == null) fail(((sfDetailP059)=>new SfProjectCopyText("/source_370dc940b42f0b3f04c6d4f1",`终态任务缺少terminalAt:${sfDetailP059}`,{p0:sfDetailP059}))(sfCopyParameter(instanceKey)))
    if (['completed', 'failed'].includes(status) && (offeredAt == null || acceptedAt == null || currentStageKey == null)) fail(((sfDetailP060,sfDetailP117)=>new SfProjectCopyText("/source_345a2c7f7363fb95dd08b411",`${sfDetailP060}任务缺少完整进行记录:${sfDetailP117}`,{p0:sfDetailP060,p1:sfDetailP117}))(sfCopyParameter(status),sfCopyParameter(instanceKey)))
    if (definition.timePolicy === 'waits' && deadline != null) fail(((sfDetailP061)=>new SfProjectCopyText("/source_6c1a9de0a41a70dd1f4fba13",`等待玩家任务不能设置deadline:${sfDetailP061}`,{p0:sfDetailP061}))(sfCopyParameter(instanceKey)))
    if (definition.timePolicy === 'timed' && offeredAt != null && deadline == null) fail(((sfDetailP062)=>new SfProjectCopyText("/source_b0e407a4e0f21cdbd996a1be",`已揭示限时任务缺少deadline:${sfDetailP062}`,{p0:sfDetailP062}))(sfCopyParameter(instanceKey)))
    if (instance.rewardClaimKey != null) {
      key(instance.rewardClaimKey, `quests.${instanceKey}.rewardClaimKey`, CLAIM_KEY)
      if (status !== 'completed' || definition.rewardContractKey == null) fail(((sfDetailP063)=>new SfProjectCopyText("/source_95902666bce431639fe951a4",`只有完成且有奖励的任务能够记录领取凭证:${sfDetailP063}`,{p0:sfDetailP063}))(sfCopyParameter(instanceKey)))
    }
    if (instance.resultTag != null) key(instance.resultTag, `quests.${instanceKey}.resultTag`)
  }
  for (const definition of modules.quests.quests.filter(item => item.instantiationPolicy === 'session-start')) {
    if (releaseInstanceCountByDefinition.get(definition.key) !== 1) fail(((sfDetailP064)=>new SfProjectCopyText("/source_bef0c53086a47dd29122d370",`正式任务必须恰好有一个Release实例:${sfDetailP064}`,{p0:sfDetailP064}))(sfCopyParameter(definition.key)))
  }
  if (new Set(state.quests.resultTags).size !== state.quests.resultTags.length || state.quests.resultTags.some(tag => !KEY.test(tag))) fail(new SfProjectCopyText("/source_5a744a5286cb807fad8a1fd7",'quests.resultTags无效'))
  const tracking = row(state.quests.tracking, 'quests.tracking'); exact(tracking, ['primaryInstanceKey', 'pinnedInstanceKeys'], 'quests.tracking')
  const primaryInstanceKey = tracking.primaryInstanceKey == null ? null : key(tracking.primaryInstanceKey, 'quests.tracking.primaryInstanceKey')
  const pinnedInstanceKeys = Array.isArray(tracking.pinnedInstanceKeys)
    ? tracking.pinnedInstanceKeys.map((value, index) => key(value, `quests.tracking.pinnedInstanceKeys[${index}]`))
    : fail(new SfProjectCopyText("/source_4ecb5a8ebb2cc47d3b2365b5",'quests.tracking.pinnedInstanceKeys必须是数组'))
  if (pinnedInstanceKeys.length > 3 || new Set(pinnedInstanceKeys).size !== pinnedInstanceKeys.length) fail(new SfProjectCopyText("/source_c2ebf6b51df6c8c252418812",'HUD任务钉选必须唯一且最多3个'))
  if (primaryInstanceKey && !state.quests.instancesByKey[primaryInstanceKey]) fail(new SfProjectCopyText("/source_36275224906e66e03b6c2982",'主追踪任务实例不存在'))
  if (primaryInstanceKey && pinnedInstanceKeys.includes(primaryInstanceKey)) fail(new SfProjectCopyText("/source_d442be8a11f814923c1605fd",'主追踪任务不能同时钉选'))
  pinnedInstanceKeys.forEach(instanceKey => { if (!state.quests.instancesByKey[instanceKey]) fail(((sfDetailP065)=>new SfProjectCopyText("/source_4127f95bf33dbb7bfc953a98",`钉选任务实例不存在:${sfDetailP065}`,{p0:sfDetailP065}))(sfCopyParameter(instanceKey))) })
  assertUniqueKnown(state.map.revealedLocationKeys, refs.locations, 'map.revealedLocationKeys')
  for (const [regionKey, knowledge] of Object.entries(state.map.regionKnowledgeByKey)) { ref(regionKey, refs.regions, new SfProjectCopyText("/source_f6427fbfac425f26f32bf4b9",'region knowledge key')); enumValue(knowledge, ['unknown', 'heard', 'visited', 'familiar'], ((sfDetailP066)=>new SfProjectCopyText("/source_258859b3900cf98bb010d0dd",`region knowledge:${sfDetailP066}`,{p0:sfDetailP066}))(sfCopyParameter(regionKey))) }
  const locationKnowledgeEntries = Object.entries(state.map.locationKnowledgeByKey)
  if (locationKnowledgeEntries.length !== modules.world.locations.length) fail(new SfProjectCopyText("/source_46864329d0dca64deee7364a",'locationKnowledgeByKey必须覆盖全部冻结地点'))
  const knowledgeRank = { unknown: 0, heard: 1, visited: 2, familiar: 3 }
  for (const [locationKey, knowledge] of locationKnowledgeEntries) {
    ref(locationKey, refs.locations, new SfProjectCopyText("/source_4c52b0350e9a6804a727b3d7",'location knowledge key'))
    enumValue(knowledge, ['unknown', 'heard', 'visited', 'familiar'], ((sfDetailP067)=>new SfProjectCopyText("/source_cdfd3504c6d732d6526377a1",`location knowledge:${sfDetailP067}`,{p0:sfDetailP067}))(sfCopyParameter(locationKey)))
    const regionKey = modules.world.locations.find(location => location.key === locationKey)!.regionKey
    if (knowledgeRank[knowledge] > knowledgeRank[state.map.regionKnowledgeByKey[regionKey] ?? 'unknown']) fail(((sfDetailP068)=>new SfProjectCopyText("/source_8ef6a3083fee31c0208be1be",`地点认知不能高于所属地区:${sfDetailP068}`,{p0:sfDetailP068}))(sfCopyParameter(locationKey)))
  }
  const expectedRevealedLocationKeys = locationKnowledgeEntries.filter(([, knowledge]) => knowledge !== 'unknown').map(([locationKey]) => locationKey).sort()
  if (canonicalProductProductionJsonV2([...state.map.revealedLocationKeys].sort()) !== canonicalProductProductionJsonV2(expectedRevealedLocationKeys)) fail(new SfProjectCopyText("/source_0ba9bb6999fdcf598c511f35",'revealedLocationKeys必须由地点认知派生'))
  assertUniqueKnown(state.map.unlockedFastTravelPointKeys, refs.travelPoints, 'map.unlockedFastTravelPointKeys')
  for (const pointKey of state.map.unlockedFastTravelPointKeys) {
    const locationKey = modules.world.fastTravelPoints.find(point => point.key === pointKey)!.locationKey
    if (knowledgeRank[state.map.locationKnowledgeByKey[locationKey] ?? 'unknown'] < knowledgeRank.visited) fail(((sfDetailP069)=>new SfProjectCopyText("/source_9d85a16de483841765e6dfbc",`快速旅行点所属地点尚未到访:${sfDetailP069}`,{p0:sfDetailP069}))(sfCopyParameter(pointKey)))
  }
  assertUniqueKnown(state.map.openEdgeKeys, refs.edges, 'map.openEdgeKeys')
  int(state.time.worldMinute, 'time.worldMinute')
  const currentWeatherEpoch = Math.floor(state.time.worldMinute / modules['time-weather'].weatherUpdateIntervalMinutes)
  const lastWeatherSettlementEpoch = int(state.time.lastWeatherSettlementEpoch, 'time.lastWeatherSettlementEpoch')
  if (lastWeatherSettlementEpoch > currentWeatherEpoch) fail(new SfProjectCopyText("/source_2bc0ef46a72e732b0a6a7654",'最近天气结算周期不能晚于当前世界时间'))
  const minuteInDay = state.time.worldMinute % modules['time-weather'].minutesPerDay
  const currentPeriod = modules['time-weather'].timePeriods.find(period => minuteInDay >= period.startMinute && minuteInDay < period.endMinute)
    ?? fail(new SfProjectCopyText("/source_b9c22179be29baefdfbadbf0",'当前世界时间无法映射时间段'))
  const currentPeriodStart = Math.floor(state.time.worldMinute / modules['time-weather'].minutesPerDay) * modules['time-weather'].minutesPerDay + currentPeriod.startMinute
  const lastActorScheduleSettlementWorldMinute = int(state.time.lastActorScheduleSettlementWorldMinute, 'time.lastActorScheduleSettlementWorldMinute')
  if (lastActorScheduleSettlementWorldMinute > currentPeriodStart) fail(new SfProjectCopyText("/source_05ebf57811ab30df84908ccb",'最近角色日程结算不能晚于当前时间段起点'))
  if (canonicalProductProductionJsonV2(Object.keys(state.time.currentWeatherByRegionKey).sort()) !== canonicalProductProductionJsonV2(modules.world.regions.map(region => region.key).sort())) fail(new SfProjectCopyText("/source_5b7b84aa004d141848fdd652",'currentWeatherByRegionKey必须覆盖全部冻结地区'))
  for (const [regionKey, weatherKey] of Object.entries(state.time.currentWeatherByRegionKey)) { ref(regionKey, refs.regions, new SfProjectCopyText("/source_3569375054cb68533d613af4",'weather region key')); ref(weatherKey, refs.weather, new SfProjectCopyText("/source_cb12b3446f46419b2f1d3669",'weather key')) }
  for (const [deadlineKey, deadline] of Object.entries(state.time.deadlineWorldMinuteByKey)) { key(deadlineKey, new SfProjectCopyText("/source_5cb34d4978182282c2a03940",'deadline key')); int(deadline, `deadline:${deadlineKey}`) }
  exact(row(state.relationships, 'relationships'), ['morality', 'factionAffinityByKey', 'storyModifierByActorKey'], 'relationships')
  numberValue(state.relationships.morality, 'relationships.morality', modules.relationships.morality.minimum, modules.relationships.morality.maximum)
  if (canonicalProductProductionJsonV2(Object.keys(state.relationships.factionAffinityByKey).sort()) !== canonicalProductProductionJsonV2(modules.actors.factions.map(faction => faction.key).sort())) fail(new SfProjectCopyText("/source_30e84e480d1f6ae881a51d5d",'factionAffinityByKey必须覆盖全部冻结阵营'))
  for (const [factionKey, value] of Object.entries(state.relationships.factionAffinityByKey)) { ref(factionKey, refs.factions, new SfProjectCopyText("/source_a3418227890b778bc27d1cb4",'faction affinity key')); numberValue(value, new SfProjectCopyText("/source_34d0115e89bc44d6e9a39378",'faction affinity'), modules.relationships.factionAffinity.minimum, modules.relationships.factionAffinity.maximum) }
  for (const [actorKey, value] of Object.entries(state.relationships.storyModifierByActorKey)) { ref(actorKey, refs.actors, new SfProjectCopyText("/source_b029024e5700d43f7542774f",'story modifier actor')); numberValue(value, new SfProjectCopyText("/source_3ccefd0d74408e548858f247",'story modifier'), -modules.relationships.attitude.explicitStoryModifierCap, modules.relationships.attitude.explicitStoryModifierCap) }
  if (state.combat) ref(state.combat.encounterKey, refs.encounters, new SfProjectCopyText("/source_60d6f758b67c601ebcec1bd3",'combat encounterKey'))
  validateTextOpenWorldCombatRuntimeStateV1({ modules, state })
  const defeated = state.combat?.status === 'defeat'
  const pendingDefeat = state.combat && 'version' in state.combat
    && state.combat.status === 'active' && state.combat.phase === 'action-resolved' && state.player.health === 0
  if ((state.player.health === 0) !== (defeated || Boolean(pendingDefeat))) fail(new SfProjectCopyText("/source_c885c73c5b9ea763ebb2d8d4",'生命为0必须处于战败或待战败结算状态'))
  for (const actorDefinition of modules.actors.actors) if (!state.actors[actorDefinition.key]) fail(((sfDetailP070)=>new SfProjectCopyText("/source_82d353004895d09cc5b3eb04",`Actor运行状态缺失:${sfDetailP070}`,{p0:sfDetailP070}))(sfCopyParameter(actorDefinition.key)))
  for (const [actorKey, actor] of Object.entries(state.actors)) { ref(actorKey, refs.actors, new SfProjectCopyText("/source_20be4d1e66e61901518b4ea3",'actors key')); if (typeof actor.alive !== 'boolean' || typeof actor.present !== 'boolean' || (!actor.alive && actor.present)) fail(((sfDetailP071)=>new SfProjectCopyText("/source_5bb3b60745fd9df91d9cb1d9",`actors.${sfDetailP071}生存/在场状态无效`,{p0:sfDetailP071}))(sfCopyParameter(actorKey))); ref(actor.locationKey, refs.locations, `actors.${actorKey}.locationKey`); text(actor.scheduleState, `actors.${actorKey}.scheduleState`) }
  for (const [regionKey, regionState] of Object.entries(state.world.regionStateByKey)) { ref(regionKey, refs.regions, new SfProjectCopyText("/source_344090f805d12b04b0acb120",'region state key')); text(regionState, ((sfDetailP072)=>new SfProjectCopyText("/source_4e00a1c3886d6b5c24c8c3dc",`region state:${sfDetailP072}`,{p0:sfDetailP072}))(sfCopyParameter(regionKey))) }
  for (const [regionKey, pressure] of Object.entries(state.world.regionPressureByKey)) { ref(regionKey, refs.regions, new SfProjectCopyText("/source_5f00c118f09203fb7038dc20",'region pressure key')); numberValue(pressure, ((sfDetailP073)=>new SfProjectCopyText("/source_d9ea70f362425a0055b12789",`region pressure:${sfDetailP073}`,{p0:sfDetailP073}))(sfCopyParameter(regionKey))) }
  for (const [factionKey, factionState] of Object.entries(state.world.factionStateByKey)) { ref(factionKey, refs.factions, new SfProjectCopyText("/source_2ae5e548f6476fbbbcd4b54c",'faction state key')); text(factionState, ((sfDetailP074)=>new SfProjectCopyText("/source_dcdf4522d5f1267caa100c26",`faction state:${sfDetailP074}`,{p0:sfDetailP074}))(sfCopyParameter(factionKey))) }
  for (const [endingKey, eligible] of Object.entries(state.world.endingEligibleByKey)) { ref(endingKey, refs.endings, new SfProjectCopyText("/source_ee229db8ca219c745f0a6650",'ending eligible key')); if (typeof eligible !== 'boolean') fail(((sfDetailP075)=>new SfProjectCopyText("/source_39385cd63041e2dd780e3801",`ending eligible:${sfDetailP075}必须是boolean`,{p0:sfDetailP075}))(sfCopyParameter(endingKey))) }
  for (const [knowledgeKey, visibility] of Object.entries(state.knowledge.visibilityByKey)) { ref(knowledgeKey, refs.knowledge, new SfProjectCopyText("/source_00e9855035402dc5a2e4cdda",'knowledge key')); enumValue(visibility, ['hidden', 'rumor', 'known'], ((sfDetailP076)=>new SfProjectCopyText("/source_9bfd77fafa051a24294d7e88",`knowledge visibility:${sfDetailP076}`,{p0:sfDetailP076}))(sfCopyParameter(knowledgeKey))) }
  assertUniqueKnown(state.knowledge.readRumorKeys, refs.rumors, 'knowledge.readRumorKeys')
  assertUniqueKnown(state.knowledge.earnedAchievementKeys, refs.achievements, 'knowledge.earnedAchievementKeys')
  assertUniqueKnown(state.knowledge.seenRandomEventKeys, new Set(modules.director.randomEvents.map(item => item.key)), 'knowledge.seenRandomEventKeys')
  if (state.knowledge.history.length > modules.director.rules.historyLimit) fail(new SfProjectCopyText("/source_d7d97b0c65707c7e44be15a5",'玩家知识历程超过Release预算'))
  state.knowledge.history.forEach((item, index) => {
    exact(row(item, `knowledge.history[${index}]`), ['kind', 'targetKey', 'sourceKey', 'regionKey', 'worldMinute'], `knowledge.history[${index}]`)
    enumValue(item.kind, ['knowledge-revealed', 'rumor-read', 'achievement-earned', 'random-event-seen'], `knowledge.history[${index}].kind`)
    key(item.targetKey, `knowledge.history[${index}].targetKey`); key(item.sourceKey, `knowledge.history[${index}].sourceKey`)
    ref(item.regionKey, refs.regions, `knowledge.history[${index}].regionKey`); int(item.worldMinute, `knowledge.history[${index}].worldMinute`, 0, state.time.worldMinute)
  })
  assertUniqueKnown(state.endings.unlockedKeys, refs.endings, 'endings.unlockedKeys')
  if (state.endings.reachedKey != null && (!refs.endings.has(state.endings.reachedKey) || !state.endings.unlockedKeys.includes(state.endings.reachedKey))) fail(new SfProjectCopyText("/source_b7e45848215a048cf753194b",'reached ending无效'))
  if (new Set(state.appliedClaimKeys).size !== state.appliedClaimKeys.length || state.appliedClaimKeys.some(item => !CLAIM_KEY.test(item))) fail(new SfProjectCopyText("/source_98324a0c026e445ce0bb6519",'appliedClaimKeys无效'))
  for (const [instanceId, instance] of Object.entries(state.inventory.itemInstances)) {
    if (instance.acquiredByClaimKey !== 'initial-build' && !state.appliedClaimKeys.includes(instance.acquiredByClaimKey)) {
      fail(((sfDetailP077)=>new SfProjectCopyText("/source_2734876f39cc6b43fb2ad0d2",`物品实例获得来源没有正式claim证据:${sfDetailP077}`,{p0:sfDetailP077}))(sfCopyParameter(instanceId)))
    }
  }
  if (!modules.world.locations.some(item => item.key === state.map.currentLocationKey)) fail(new SfProjectCopyText("/source_3499a77afc19a09a38b2bb78",'currentLocationKey不存在'))
  if (knowledgeRank[state.map.locationKnowledgeByKey[state.map.currentLocationKey] ?? 'unknown'] < knowledgeRank.visited) fail(new SfProjectCopyText("/source_0c5172169f665c9a6ad27bef",'当前位置必须已经到访'))
  if (state.map.travel) {
    const edge = modules.world.edges.find(candidate => candidate.key === state.map.travel!.edgeKey) ?? fail(new SfProjectCopyText("/source_37596b38398d1d8675d3e775",'travel edgeKey不存在'))
    const directionAllowed = edge.fromLocationKey === state.map.currentLocationKey && edge.toLocationKey === state.map.travel.destinationLocationKey
      || edge.bidirectional && edge.toLocationKey === state.map.currentLocationKey && edge.fromLocationKey === state.map.travel.destinationLocationKey
    if (!directionAllowed) fail(new SfProjectCopyText("/source_9b8cc9f909115c54c929e0d5",'travel状态端点或方向无效'))
  }
}

function synchronizePlayerResourceCaps(state: TextOpenWorldEffectStateV1, modules: TextOpenWorldParsedModulesV1) {
  const before = { maximumHealth: state.player.maximumHealth, maximumSkillResource: state.player.maximumSkillResource }
  const derived = deriveTextOpenWorldPlayerStatsFromModulesV1({
    modules, level: state.player.level, attributes: state.player.attributes,
    equippedItemKeyBySlot: deriveTextOpenWorldEquippedItemKeysV1(modules, state.inventory),
  })
  state.player.health = Math.min(derived.maximumHealth, Math.max(0, state.player.health + derived.maximumHealth - before.maximumHealth))
  state.player.skillResource = Math.min(derived.maximumSkillResource, Math.max(0, state.player.skillResource + derived.maximumSkillResource - before.maximumSkillResource))
  state.player.maximumHealth = derived.maximumHealth
  state.player.maximumSkillResource = derived.maximumSkillResource
}

function recalculateEquipmentResourceCaps(state: TextOpenWorldEffectStateV1, modules: TextOpenWorldParsedModulesV1) {
  const derived = deriveTextOpenWorldPlayerStatsFromModulesV1({
    modules, level: state.player.level, attributes: state.player.attributes,
    equippedItemKeyBySlot: deriveTextOpenWorldEquippedItemKeysV1(modules, state.inventory),
  })
  state.player.health = Math.min(state.player.health, derived.maximumHealth)
  state.player.skillResource = Math.min(state.player.skillResource, derived.maximumSkillResource)
  state.player.maximumHealth = derived.maximumHealth
  state.player.maximumSkillResource = derived.maximumSkillResource
}

function applyDefinitions(
  stateValue: TextOpenWorldEffectStateV1,
  effects: TextOpenWorldEffectDefinitionV1[],
  claimKey: string,
  modules: TextOpenWorldParsedModulesV1,
  authorization: TextOpenWorldEffectPlanV1['authorization'],
  questTransitions: TextOpenWorldQuestTransitionCatalogV1,
  objectives: TextOpenWorldObjectiveCatalogV1,
  tracking: TextOpenWorldQuestTrackingCatalogV1,
  fastTravel: TextOpenWorldFastTravelCatalogV1,
  weather: TextOpenWorldWeatherCatalogV1,
  actorSchedules: TextOpenWorldActorScheduleCatalogV1,
  actorLifecycle: TextOpenWorldActorLifecycleCatalogV1,
  crime: ReturnType<typeof createTextOpenWorldCrimeCatalogV1>,
  combatState: ReturnType<typeof createTextOpenWorldCombatStateMachineV1>,
  combatActions: ReturnType<typeof createTextOpenWorldCombatActionCatalogV1>,
  crafting: ReturnType<typeof createTextOpenWorldCraftingCatalogV1>,
  economy: ReturnType<typeof createTextOpenWorldEconomyCatalogV1>,
  director: ReturnType<typeof createTextOpenWorldDirectorCatalogV1>,
) {
  validateTextOpenWorldEffectStateV1(stateValue, modules)
  if (stateValue.appliedClaimKeys.includes(claimKey)) fail(((sfDetailP078)=>new SfProjectCopyText("/source_248dab2d7e1934aeb9db026c",`claim已应用:${sfDetailP078}`,{p0:sfDetailP078}))(sfCopyParameter(claimKey)))
  const state = structuredClone(stateValue); const changes: TextOpenWorldEffectChangeV1[] = []
  const item = (itemKey: string) => modules.items.items.find(candidate => candidate.key === itemKey) ?? fail(((sfDetailP079)=>new SfProjectCopyText("/source_057cd79602c676ba815611d7",`物品不存在:${sfDetailP079}`,{p0:sfDetailP079}))(sfCopyParameter(itemKey)))
  const questTransitionEffects = effects.filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'transition-quest' }> => effect.operation === 'transition-quest')
  const questTransitionPositions = effects.flatMap((effect, index) => effect.operation === 'transition-quest' ? [index] : [])
  if (questTransitionEffects.length) {
    if (authorization?.kind !== 'quest-transition') fail(new SfProjectCopyText("/source_6d220f89af6e5fffab93a186",'任务状态Effect缺少QuestTransition授权'))
    if (questTransitionEffects.length !== authorization.transitions.length) fail(new SfProjectCopyText("/source_b38e7a053a838614e2253de6",'任务状态Effect与授权步数不一致'))
    if (questTransitionPositions[questTransitionPositions.length - 1] - questTransitionPositions[0] + 1 !== questTransitionPositions.length) fail(new SfProjectCopyText("/source_41815089396a86860d1583ac",'同一任务迁移序列必须连续执行'))
    questTransitionEffects.forEach((effect, index) => {
      const step = authorization.transitions[index]
      if (effect.payload.questKey !== authorization.definitionKey || effect.payload.status !== step.toStatus || effect.payload.stageKey !== step.stageKey) fail(((sfDetailP080)=>new SfProjectCopyText("/source_a669d489e93a30cee2a03d8c",`任务状态Effect与授权不一致:${sfDetailP080}`,{p0:sfDetailP080}))(sfCopyParameter(effect.key)))
    })
  } else if (authorization?.kind === 'quest-transition') fail(new SfProjectCopyText("/source_29bdc011a0fbfd51069181c8",'QuestTransition授权没有对应任务状态Effect'))
  const objectiveEffects = effects.filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'complete-objective' }> => effect.operation === 'complete-objective')
  if (objectiveEffects.length) {
    if (objectiveEffects.length !== 1 || authorization?.kind !== 'quest-objective') fail(new SfProjectCopyText("/source_c2a4bf6f17380acf51431f88",'Objective状态Effect缺少唯一实例授权'))
    if (objectiveEffects[0].payload.objectiveKey !== authorization.objectiveKey) fail(new SfProjectCopyText("/source_c1ed31ede2a36c4c110b9ce3",'Objective状态Effect与授权不一致'))
  } else if (authorization?.kind === 'quest-objective') fail(new SfProjectCopyText("/source_3e3187aeb5ad35038aad6676",'Objective授权没有对应状态Effect'))
  const trackingEffects = effects.filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'track-quest' | 'untrack-quest' }> => effect.operation === 'track-quest' || effect.operation === 'untrack-quest')
  if (trackingEffects.length) {
    if (trackingEffects.length !== 1 || authorization?.kind !== 'quest-tracking') fail(new SfProjectCopyText("/source_b5a893b2c285426fa825db8a",'任务追踪Effect缺少唯一实例授权'))
    const expectedOperation = trackingEffects[0].operation === 'track-quest' ? 'track' : 'untrack'
    if (authorization.operation !== expectedOperation || authorization.slot !== trackingEffects[0].payload.slot) fail(new SfProjectCopyText("/source_fa58ecc60ae87a20d7ab7f6c",'任务追踪Effect与授权不一致'))
  } else if (authorization?.kind === 'quest-tracking') fail(new SfProjectCopyText("/source_5f1ce113b6225fec727131b5",'任务追踪授权没有对应状态Effect'))
  const fastTravelEffects = effects.filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'fast-travel' }> => effect.operation === 'fast-travel')
  if (fastTravelEffects.length) {
    if (fastTravelEffects.length !== 1 || effects.length !== 1 || authorization?.kind !== 'fast-travel') fail(new SfProjectCopyText("/source_f907f747be7bbbc0829a0118",'快速旅行Effect缺少唯一命令授权'))
    fastTravel.assertAuthorization({ state: stateValue, effect: fastTravelEffects[0], authorization })
  } else if (authorization?.kind === 'fast-travel') fail(new SfProjectCopyText("/source_e4477b5187c6e327b36faf70",'快速旅行授权没有对应Effect'))
  const weatherEffects = effects.filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'settle-weather' }> => effect.operation === 'settle-weather')
  if (weatherEffects.length) {
    if (weatherEffects.length !== 1 || effects.length !== 1 || authorization?.kind !== 'weather-settlement') fail(new SfProjectCopyText("/source_5d80cb0ef5df052983ef1111",'天气结算Effect缺少唯一命令授权'))
    weather.assertAuthorization({ state: stateValue, authorization })
  } else if (authorization?.kind === 'weather-settlement') fail(new SfProjectCopyText("/source_ab535fd6870f7e30a14e1c3b",'天气结算授权没有对应Effect'))
  const actorScheduleEffects = effects.filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'settle-actor-schedules' }> => effect.operation === 'settle-actor-schedules')
  if (actorScheduleEffects.length) {
    if (actorScheduleEffects.length !== 1 || effects.length !== 1 || authorization?.kind !== 'actor-schedule-settlement') fail(new SfProjectCopyText("/source_79566ae8bf610469222a9687",'角色日程结算Effect缺少唯一命令授权'))
    actorSchedules.assertAuthorization({ state: stateValue, authorization })
  } else if (authorization?.kind === 'actor-schedule-settlement') fail(new SfProjectCopyText("/source_135078ae703c507dbef6e8f0",'角色日程结算授权没有对应Effect'))
  const crimeEffectKeys = new Set(modules.relationships.crimeActions.flatMap(crimeDefinition => {
    const action = modules.actions.actions.find(candidate => candidate.key === crimeDefinition.actionKey)!
    return [...action.costEffectKeys, ...action.successEffectKeys, ...action.failureEffectKeys, ...crimeDefinition.witnessedEffectKeys]
  }))
  const includesCrimeEffect = effects.some(effect => crimeEffectKeys.has(effect.key))
  if (authorization?.kind === 'crime') {
    if (!includesCrimeEffect || canonicalProductProductionJsonV2(authorization.effectKeys) !== canonicalProductProductionJsonV2(effects.map(effect => effect.key))) {
      fail(new SfProjectCopyText("/source_dd58a7338f42eed181bc068f",'犯罪授权与Effect集合不一致'))
    }
    crime.assertAuthorization({ authorization, state: stateValue })
  } else if (includesCrimeEffect) fail(new SfProjectCopyText("/source_ed20e49d877390d83e7882da",'犯罪Effect缺少犯罪授权'))
  const combatSettlementEffects = effects.filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'settle-combat-state' }> => effect.operation === 'settle-combat-state')
  if (combatSettlementEffects.length) {
    if (combatSettlementEffects.length !== 1 || effects.length !== 1 || authorization?.kind !== 'combat-transition') fail(new SfProjectCopyText("/source_72218c9428e11e090e7caf59",'战斗阶段Effect缺少唯一CombatTransition授权'))
    combatState.assertAuthorization({ state: stateValue, authorization })
  } else if (authorization?.kind === 'combat-transition') fail(new SfProjectCopyText("/source_638d1e7240e2198320af7816",'CombatTransition授权没有对应Effect'))
  const combatActionEffects = effects.filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-combat-action' }> => effect.operation === 'perform-combat-action')
  if (combatActionEffects.length) {
    if (combatActionEffects.length !== 1 || authorization?.kind !== 'combat-action') fail(new SfProjectCopyText("/source_7925dd5936a8ed65eb0304fc",'战斗行动Effect缺少唯一CombatAction授权'))
    if (canonicalProductProductionJsonV2(authorization.effectKeys) !== canonicalProductProductionJsonV2(effects.map(effect => effect.key))) fail(new SfProjectCopyText("/source_bb42147c60b8a3dfb983afa3",'战斗行动授权与Effect集合不一致'))
    combatActions.assertAuthorization({ state: stateValue, authorization })
  } else if (authorization?.kind === 'combat-action') fail(new SfProjectCopyText("/source_d6c7da10dfb3b53a8f5a3df5",'CombatAction授权没有对应Effect'))
  const craftingEffects = effects.filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-crafting' }> => effect.operation === 'perform-crafting')
  if (craftingEffects.length) {
    if (craftingEffects.length !== 1 || authorization?.kind !== 'crafting') fail(new SfProjectCopyText("/source_5918b3e14b1b9b41013d0a1d",'制作Effect缺少唯一Crafting授权'))
    if (modules.actions.version >= 19) {
      const recipeKey = craftingEffects[0].payload.recipeKey
      const proof = effects[1]
      if (effects.length !== 2 || effects[0] !== craftingEffects[0]
        || proof?.operation !== 'set-world-flag' || proof.key !== `effect.fulfillment.recipe.${recipeKey}`
        || proof.payload.flagKey !== `flag.fulfillment.recipe.${recipeKey}` || proof.payload.value !== true) {
        fail(new SfProjectCopyText("/source_54edb2bfd81f65793a32dbe9",'制作证据必须与已授权制作在同一原子批次提交'))
      }
    } else if (effects.length !== 1) fail(new SfProjectCopyText("/source_d475f67588d40d0c8aa158c6",'旧制作Effect不能附加新操作证据'))
    if (craftingEffects[0].payload.recipeKey !== authorization.recipeKey) fail(new SfProjectCopyText("/source_11738eb94b6cee24d1d22e3b",'制作Effect与配方授权不一致'))
    crafting.assertAuthorization({ state: stateValue, authorization })
  } else if (authorization?.kind === 'crafting') fail(new SfProjectCopyText("/source_c02fb771081fb9ddde9ca85a",'Crafting授权没有对应Effect'))
  else if (modules.actions.version >= 19 && effects.some(effect => effect.operation === 'set-world-flag'
    && effect.payload.flagKey.startsWith('flag.fulfillment.recipe.'))) fail(new SfProjectCopyText("/source_db90f760226ee64e87b3a727",'制作证据不能脱离实际制作独立提交'))
  const transactionEffects = effects.filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-transaction' }> => effect.operation === 'perform-transaction')
  if (transactionEffects.length) {
    if (transactionEffects.length !== 1 || authorization?.kind !== 'transaction') fail(new SfProjectCopyText("/source_7d968075dbd55a4099030a25",'交易Effect缺少唯一Transaction授权'))
    if (modules.actions.version >= 20 && authorization.transactionKind === 'buy') {
      const proof = effects[1]
      if (effects.length !== 2 || effects[0] !== transactionEffects[0] || proof?.operation !== 'prove-purchase'
        || proof.payload.vendorKey !== authorization.vendorKey || proof.key !== `effect.fulfillment.purchase.${authorization.vendorKey}`) fail(new SfProjectCopyText("/source_c2e2393134626c8e71d1f6b2",'购买证据必须与精确物品交易原子提交'))
    } else if (effects.length !== 1) fail(new SfProjectCopyText("/source_2188b7454d7424360159493d",'旧交易或出售不能附加购买证据'))
    if (transactionEffects[0].payload.kind !== authorization.transactionKind || transactionEffects[0].payload.vendorKey !== authorization.vendorKey) fail(new SfProjectCopyText("/source_6ca6fca9cf0fccea3aea3b49",'交易Effect与授权不一致'))
    economy.assertAuthorization({ state: stateValue, authorization })
  } else if (authorization?.kind === 'transaction') fail(new SfProjectCopyText("/source_1ae887eb25ec59de6a2a64e5",'Transaction授权没有对应Effect'))
  else if (effects.some(effect => effect.operation === 'prove-purchase')) fail(new SfProjectCopyText("/source_c36ef647e71df29aba9dc65b",'购买证据不能脱离真实交易提交'))
  if (modules.actions.version >= 20 && effects.some(effect => effect.operation === 'set-world-flag'
    && effect.payload.flagKey.startsWith('flag.fulfillment.purchase.'))) fail(new SfProjectCopyText("/source_e97e48efad15353c9349e681",'购买证据不能通过任意标志伪造'))
  const directorEffects = effects.filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'settle-director' }> => effect.operation === 'settle-director')
  if (directorEffects.length) {
    if (directorEffects.length !== 1 || authorization?.kind !== 'director-settlement') fail(new SfProjectCopyText("/source_7199a36d3a7702fc88367fbe",'Director结算Effect缺少唯一Director授权'))
    const dynamicEffectKeys = effects.filter(effect => effect.operation !== 'settle-director').map(effect => effect.key)
    if (canonicalProductProductionJsonV2(dynamicEffectKeys) !== canonicalProductProductionJsonV2(authorization.selection.effectKeys)) fail(new SfProjectCopyText("/source_6356ab192f459abbd06e982d",'Director动态Effect集合与授权不一致'))
    director.assertAuthorization({ state: stateValue, authorization })
  } else if (authorization?.kind === 'director-settlement') fail(new SfProjectCopyText("/source_d5ef527dea49e07282458440",'Director授权没有对应结算Effect'))
  let questTransitionsApplied = false
  for (const effect of effects) {
    switch (effect.operation) {
      case 'change-player-resource': {
        const { payload } = effect
        const field = payload.resource === 'health' ? 'health' : 'skillResource'
        const maximum = payload.resource === 'health' ? state.player.maximumHealth : state.player.maximumSkillResource
        const before = state.player[field]
        const requestedAfter = before + payload.amount
        if (requestedAfter < 0) fail(((sfDetailP081,sfDetailP118)=>new SfProjectCopyText("/source_4ad4bf268b575089b729425d",`${sfDetailP081}会让${sfDetailP118}越界`,{p0:sfDetailP081,p1:sfDetailP118}))(sfCopyParameter(effect.key),sfCopyParameter(payload.resource)))
        const after = payload.amount > 0 ? Math.min(maximum, requestedAfter) : requestedAfter
        if (after > maximum) fail(((sfDetailP082,sfDetailP119)=>new SfProjectCopyText("/source_4ad4bf268b575089b729425d",`${sfDetailP082}会让${sfDetailP119}越界`,{p0:sfDetailP082,p1:sfDetailP119}))(sfCopyParameter(effect.key),sfCopyParameter(payload.resource)))
        const appliedAmount = after - before
        state.player[field] = after
        record(changes, effect, ((p0, p1, p2) => new SfProjectCopyText('/source_c2c1323ab13171850688afc5', `玩家${p0}变化${p1}${p2}`, { p0, p1, p2 }))(sfCopyParameter(payload.resource), sfCopyParameter(appliedAmount), sfCopyParameter(appliedAmount !== payload.amount ? new SfProjectCopyText('/source_e8c9f4c1226779fb21529b6c', '（已按上限封顶）') : '')), before, after)
        break
      }
      case 'grant-experience': {
        const { payload } = effect
        const before = {
          experience: state.player.experience, level: state.player.level, attributes: structuredClone(state.player.attributes),
          health: state.player.health, maximumHealth: state.player.maximumHealth,
          skillResource: state.player.skillResource, maximumSkillResource: state.player.maximumSkillResource,
          learnedSkillKeys: [...state.player.learnedSkillKeys],
        }
        const maximumExperience = modules.progression.levels[modules.progression.rules.maximumLevel - 1].cumulativeExperience
        const appliedExperience = Math.min(payload.amount, maximumExperience - state.player.experience)
        state.player.experience += appliedExperience
        const nextLevel = levelForTextOpenWorldExperienceV1(modules, state.player.experience)
        for (let level = state.player.level + 1; level <= nextLevel; level += 1) {
          const growth = modules.progression.levels[level - 1].attributeGrowth
          state.player.attributes.power += growth.power
          state.player.attributes.vitality += growth.vitality
          state.player.attributes.agility += growth.agility
          modules.progression.levels[level - 1].unlockedSkillKeys.forEach(skillKey => addUnique(state.player.learnedSkillKeys, skillKey))
        }
        state.player.level = Math.min(nextLevel, modules.progression.rules.maximumLevel)
        synchronizePlayerResourceCaps(state, modules)
        record(changes, effect, ((p0, p1) => new SfProjectCopyText('/source_eca0df5f7381aa48c4063dd7', `获得${p0}经验${p1}`, { p0, p1 }))(sfCopyParameter(appliedExperience), sfCopyParameter(appliedExperience < payload.amount ? ((p0) => new SfProjectCopyText('/source_d6f21def1b03d0c8cfa41675', `（${p0}点因满级封顶未计入）`, { p0 }))(sfCopyParameter(payload.amount - appliedExperience)) : '')), before, {
          experience: state.player.experience, level: state.player.level, attributes: structuredClone(state.player.attributes),
          health: state.player.health, maximumHealth: state.player.maximumHealth,
          skillResource: state.player.skillResource, maximumSkillResource: state.player.maximumSkillResource,
          learnedSkillKeys: [...state.player.learnedSkillKeys], appliedExperience, discardedExperience: payload.amount - appliedExperience,
        })
        break
      }
      case 'apply-status':
      case 'remove-status': {
        const { payload } = effect
        const before = state.player.statusKeys.includes(payload.statusKey)
        if (effect.operation === 'apply-status') {
          if (before) fail(((sfDetailP083)=>new SfProjectCopyText("/source_548a31cd9ad89a5fe4f77c0d",`${sfDetailP083}不能重复施加已有状态`,{p0:sfDetailP083}))(sfCopyParameter(effect.key)))
          addUnique(state.player.statusKeys, payload.statusKey)
        } else {
          if (!before) fail(((sfDetailP084)=>new SfProjectCopyText("/source_ef2b76eb927b94966eebd155",`${sfDetailP084}不能移除不存在的状态`,{p0:sfDetailP084}))(sfCopyParameter(effect.key)))
          remove(state.player.statusKeys, payload.statusKey)
        }
        record(changes, effect, `${effect.operation}:${payload.statusKey}`, before, state.player.statusKeys.includes(payload.statusKey))
        break
      }
      case 'grant-item':
      case 'remove-item': {
        const { payload } = effect
        const removalReason = effect.operation === 'remove-item' ? effect.payload.reason : null
        const definition = item(payload.itemKey)
        if (effect.operation === 'grant-item' && effect.payload.ifAbsent) {
          const held = definition.stackPolicy === 'stacked'
            ? state.inventory.stackQuantities[payload.itemKey] ?? 0
            : Object.values(state.inventory.itemInstances).filter(instance => instance.itemKey === payload.itemKey).length
          if (held > 0) {
            record(changes, effect, `retain-item:${payload.itemKey}`, held, held)
            break
          }
        }
        if (effect.operation === 'remove-item') {
          if (definition.critical) fail(((sfDetailP085)=>new SfProjectCopyText("/source_7c516367da869e89c8dde1d6",`${sfDetailP085}不能移除关键物品`,{p0:sfDetailP085}))(sfCopyParameter(effect.key)))
          if (removalReason === 'fulfillment' && (modules.actions.version < 19 || (definition.stackPolicy !== 'stacked' && (modules.actions.version < 20 || definition.unique || definition.kind !== 'equipment')))) fail(((sfDetailP086)=>new SfProjectCopyText("/source_80988eda59fddddb86fcc9e6",`${sfDetailP086}交付物品缺少新版结算合同`,{p0:sfDetailP086}))(sfCopyParameter(effect.key)))
          if (removalReason === 'consume' && !definition.consumable) fail(((sfDetailP087)=>new SfProjectCopyText("/source_d1e382a8c15c78a3257dde8e",`${sfDetailP087}目标不是消耗品`,{p0:sfDetailP087}))(sfCopyParameter(effect.key)))
          if (removalReason === 'drop' && !definition.droppable) fail(((sfDetailP088)=>new SfProjectCopyText("/source_cfdc7adb4e65ae94d133663a",`${sfDetailP088}目标不可丢弃`,{p0:sfDetailP088}))(sfCopyParameter(effect.key)))
          if (removalReason === 'sell' && !definition.sellable) fail(((sfDetailP089)=>new SfProjectCopyText("/source_a0af123c254569057bc88f8e",`${sfDetailP089}目标不可出售`,{p0:sfDetailP089}))(sfCopyParameter(effect.key)))
        }
        if (definition.stackPolicy === 'stacked') {
          const before = state.inventory.stackQuantities[payload.itemKey] ?? 0
          const after = before + (effect.operation === 'grant-item' ? payload.quantity : -payload.quantity)
          if (after < 0 || after > definition.maximumStack!) fail(((sfDetailP090)=>new SfProjectCopyText("/source_8294e0b6177fea8d8a2605dc",`${sfDetailP090}物品堆叠数量无效`,{p0:sfDetailP090}))(sfCopyParameter(effect.key)))
          if (after === 0) delete state.inventory.stackQuantities[payload.itemKey]
          else state.inventory.stackQuantities[payload.itemKey] = after
          record(changes, effect, `${effect.operation}:${payload.itemKey}:${removalReason ?? 'grant'}`, before, after)
        } else {
          const before = Object.entries(state.inventory.itemInstances).filter(([, instance]) => instance.itemKey === payload.itemKey).map(([instanceId]) => instanceId).sort()
          if (effect.operation === 'grant-item') {
            if (definition.unique && (before.length > 0 || payload.quantity > 1)) fail(((sfDetailP091)=>new SfProjectCopyText("/source_7ac3fbc04313e5fe76ae8292",`${sfDetailP091}会重复授予唯一物品`,{p0:sfDetailP091}))(sfCopyParameter(effect.key)))
            for (let ordinal = 1; ordinal <= payload.quantity; ordinal += 1) {
              const instanceId = createTextOpenWorldItemInstanceIdV1({ appliedClaimCount: state.appliedClaimKeys.length, effectKey: effect.key, ordinal })
              if (state.inventory.itemInstances[instanceId]) fail(((sfDetailP092)=>new SfProjectCopyText("/source_9f7df33aea477c69bcb0dbee",`${sfDetailP092}物品实例ID冲突`,{p0:sfDetailP092}))(sfCopyParameter(effect.key)))
              state.inventory.itemInstances[instanceId] = { itemKey: payload.itemKey, acquiredByClaimKey: claimKey, stateTags: ['new'] }
            }
          } else {
            const equipped = new Set(Object.values(state.inventory.equippedItemInstanceIdBySlot).filter((value): value is string => value != null))
            const removable = before.filter(instanceId => !equipped.has(instanceId))
            if (removable.length < payload.quantity) fail(((sfDetailP093)=>new SfProjectCopyText("/source_603cdda3bc428f381f244ab3",`${sfDetailP093}未装备物品实例数量不足`,{p0:sfDetailP093}))(sfCopyParameter(effect.key)))
            removable.slice(0, payload.quantity).forEach(instanceId => { delete state.inventory.itemInstances[instanceId] })
          }
          const after = Object.entries(state.inventory.itemInstances).filter(([, instance]) => instance.itemKey === payload.itemKey).map(([instanceId]) => instanceId).sort()
          record(changes, effect, `${effect.operation}:${payload.itemKey}:${removalReason ?? 'grant'}`, before, after)
        }
        break
      }
      case 'equip-item':
      case 'unequip-item': {
        const { payload } = effect
        const definition = item(payload.itemKey)
        if (definition.kind !== 'equipment' || !definition.equipmentSlotKey) fail(((sfDetailP094)=>new SfProjectCopyText("/source_b44ce37fabda3ff8708c8e87",`${sfDetailP094}目标不是装备`,{p0:sfDetailP094}))(sfCopyParameter(effect.key)))
        const slot = definition.equipmentSlotKey
        const matchingInstances = Object.entries(state.inventory.itemInstances)
          .filter(([, instance]) => instance.itemKey === payload.itemKey).map(([instanceId]) => instanceId).sort()
        const before = {
          itemInstanceId: state.inventory.equippedItemInstanceIdBySlot[slot], health: state.player.health,
          maximumHealth: state.player.maximumHealth, skillResource: state.player.skillResource,
          maximumSkillResource: state.player.maximumSkillResource,
        }
        if (effect.operation === 'equip-item') {
          const alreadyEquipped = new Set(Object.values(state.inventory.equippedItemInstanceIdBySlot).filter((value): value is string => value != null))
          const instanceId = matchingInstances.find(candidate => !alreadyEquipped.has(candidate))
          if (!instanceId) fail(((sfDetailP095)=>new SfProjectCopyText("/source_a3a3ca4f40162f7522f016ac",`${sfDetailP095}没有未装备的目标物品实例`,{p0:sfDetailP095}))(sfCopyParameter(effect.key)))
          state.inventory.equippedItemInstanceIdBySlot[slot] = instanceId
        } else {
          const equippedInstanceId = before.itemInstanceId
          if (!equippedInstanceId || state.inventory.itemInstances[equippedInstanceId]?.itemKey !== payload.itemKey) fail(((sfDetailP096)=>new SfProjectCopyText("/source_d5bb57608b37fa87d4b596ed",`${sfDetailP096}目标未装备`,{p0:sfDetailP096}))(sfCopyParameter(effect.key)))
          state.inventory.equippedItemInstanceIdBySlot[slot] = null
        }
        recalculateEquipmentResourceCaps(state, modules)
        record(changes, effect, `${effect.operation}:${payload.itemKey}`, before, {
          itemInstanceId: state.inventory.equippedItemInstanceIdBySlot[slot], health: state.player.health,
          maximumHealth: state.player.maximumHealth, skillResource: state.player.skillResource,
          maximumSkillResource: state.player.maximumSkillResource,
        })
        break
      }
      case 'learn-skill': {
        const { payload } = effect; const before = state.player.learnedSkillKeys.includes(payload.skillKey)
        if (before && !(modules.actions.version >= 20 && payload.ifUnknown === true)) fail(((sfDetailP097)=>new SfProjectCopyText("/source_ce9c5d97ade3e20eaa3e1a5b",`${sfDetailP097}不能重复学习已有技能`,{p0:sfDetailP097}))(sfCopyParameter(effect.key)))
        addUnique(state.player.learnedSkillKeys, payload.skillKey); record(changes, effect, ((p0) => new SfProjectCopyText('/source_ee7beded1a2e9157cb3d926f', `学习技能:${p0}`, { p0 }))(sfCopyParameter(payload.skillKey)), before, true); break
      }
      case 'learn-recipe': {
        const { payload } = effect; const before = state.inventory.knownRecipeKeys.includes(payload.recipeKey)
        addUnique(state.inventory.knownRecipeKeys, payload.recipeKey); record(changes, effect, ((p0) => new SfProjectCopyText('/source_099d8063b99441ab99c9e6b6', `学习配方:${p0}`, { p0 }))(sfCopyParameter(payload.recipeKey)), before, true); break
      }
      case 'change-currency': {
        const { payload } = effect; const before = state.inventory.currency; const after = before + payload.amount
        if (after < 0 || after > 1_000_000_000) fail(((sfDetailP098)=>new SfProjectCopyText("/source_2e277f0d7cbfb61213e643b6",`${sfDetailP098}货币越界`,{p0:sfDetailP098}))(sfCopyParameter(effect.key)))
        state.inventory.currency = after; record(changes, effect, ((p0) => new SfProjectCopyText('/source_2ff0d9c669f100c14b210e45', `货币变化${p0}`, { p0 }))(sfCopyParameter(payload.amount)), before, after); break
      }
      case 'transition-quest': {
        if (questTransitionsApplied) break
        const questAuthorization = authorization as TextOpenWorldQuestTransitionAuthorizationV1
        const transitionChanges = questTransitions.apply({ state, authorization: questAuthorization })
        transitionChanges.forEach((change, index) => record(
          changes,
          questTransitionEffects[index],
          ((p0, p1, p2, p3) => new SfProjectCopyText('/source_b9271fa730b19ed766d7c81b', `任务实例${p0}变为${p1}${p2}${p3}`, { p0, p1, p2, p3 }))(sfCopyParameter(questAuthorization.instanceKey), sfCopyParameter(questAuthorization.transitions[index].toStatus), sfCopyParameter(change.trackingCleared ? new SfProjectCopyText('/source_fd5d74832434acfefdadd51f', '并清除HUD追踪') : ''), sfCopyParameter(change.directorMirrorsUpdated ? new SfProjectCopyText('/source_478bd314c5a60763efd332df', '并同步Director任务预算镜像') : '')),
          change.before,
          change.after,
        ))
        questTransitionsApplied = true
        break
      }
      case 'complete-objective': {
        const objectiveAuthorization = authorization as TextOpenWorldObjectiveAuthorizationV1
        const change = objectives.apply({ state, authorization: objectiveAuthorization })
        record(changes, effect, ((p0, p1) => new SfProjectCopyText('/source_530dd0abd93db94b0240e5ac', `完成任务实例目标:${p0}:${p1}`, { p0, p1 }))(sfCopyParameter(objectiveAuthorization.instanceKey), sfCopyParameter(objectiveAuthorization.objectiveKey)), change.before, change.after); break
      }
      case 'claim-quest-reward': {
        const { payload } = effect
        if (authorization?.kind !== 'reward' || authorization.rewardKey !== payload.rewardKey) fail(((sfDetailP099)=>new SfProjectCopyText("/source_dec0372171bd1a6fdf13bbba",`${sfDetailP099}缺少对应Reward授权`,{p0:sfDetailP099}))(sfCopyParameter(effect.key)))
        const instance = state.quests.instancesByKey[authorization.sourceInstanceKey] ?? fail(((sfDetailP0100)=>new SfProjectCopyText("/source_69273b6e6ed7d64646b34929",`${sfDetailP0100}任务实例不存在`,{p0:sfDetailP0100}))(sfCopyParameter(effect.key)))
        if (instance.definitionKey !== payload.questKey || instance.status !== 'completed' || instance.rewardClaimKey != null) fail(((sfDetailP0101)=>new SfProjectCopyText("/source_8e66864dd1a1093ee53f18a0",`${sfDetailP0101}任务奖励当前不可领取`,{p0:sfDetailP0101}))(sfCopyParameter(effect.key)))
        const before = instance.rewardClaimKey
        instance.rewardClaimKey = claimKey
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_99c6ae5299384729e3c82b9e', `任务实例奖励已领取:${p0}`, { p0 }))(sfCopyParameter(instance.instanceKey)), before, claimKey); break
      }
      case 'track-quest':
      case 'untrack-quest': {
        const trackingAuthorization = authorization as TextOpenWorldQuestTrackingAuthorizationV1
        const change = tracking.apply({ state, authorization: trackingAuthorization })
        record(changes, effect, ((p0, p1, p2) => new SfProjectCopyText('/source_3b48f86889e472fa12f396f9', `${p0}任务实例:${p1}:${p2}`, { p0, p1, p2 }))(sfCopyParameter(effect.operation === 'track-quest' ? new SfProjectCopyText('/source_4cabac04105746eb7cebc27f', '追踪') : new SfProjectCopyText('/source_a772c930dffa91933060c8a6', '取消追踪')), sfCopyParameter(trackingAuthorization.instanceKey), sfCopyParameter(trackingAuthorization.slot)), change.before, change.after); break
      }
      case 'change-morality': {
        const { payload } = effect; const before = state.relationships.morality; const rawAfter = before + payload.amount
        const after = authorization?.kind === 'crime' && authorization.effectKeys.includes(effect.key)
          ? Math.max(modules.relationships.morality.minimum, Math.min(modules.relationships.morality.maximum, rawAfter))
          : rawAfter
        numberValue(after, `${effect.key} morality`, modules.relationships.morality.minimum, modules.relationships.morality.maximum)
        state.relationships.morality = after; record(changes, effect, ((p0) => new SfProjectCopyText('/source_b6bb6cf02ff90158f35ae9f7', `道德变化${p0}`, { p0 }))(sfCopyParameter(after - before)), before, after); break
      }
      case 'change-faction-affinity': {
        const { payload } = effect; const before = state.relationships.factionAffinityByKey[payload.factionKey] ?? modules.relationships.factionAffinity.initial; const rawAfter = before + payload.amount
        const after = authorization?.kind === 'crime' && authorization.effectKeys.includes(effect.key)
          ? Math.max(modules.relationships.factionAffinity.minimum, Math.min(modules.relationships.factionAffinity.maximum, rawAfter))
          : rawAfter
        numberValue(after, `${effect.key} affinity`, modules.relationships.factionAffinity.minimum, modules.relationships.factionAffinity.maximum)
        state.relationships.factionAffinityByKey[payload.factionKey] = after; record(changes, effect, ((p0) => new SfProjectCopyText('/source_35996fa7dc36fa872eb4e5d1', `阵营亲合度变化${p0}`, { p0 }))(sfCopyParameter(after - before)), before, after); break
      }
      case 'set-story-modifier': {
        const { payload } = effect; const before = state.relationships.storyModifierByActorKey[payload.actorKey] ?? 0
        if (Math.abs(payload.value) > modules.relationships.attitude.explicitStoryModifierCap) fail(((sfDetailP0102)=>new SfProjectCopyText("/source_e5be94e16c4f530ab8f34255",`${sfDetailP0102}故事修正越界`,{p0:sfDetailP0102}))(sfCopyParameter(effect.key)))
        state.relationships.storyModifierByActorKey[payload.actorKey] = payload.value; record(changes, effect, new SfProjectCopyText('/source_539e67810d56d3bf4ff74f5c', '设置角色故事修正'), before, payload.value); break
      }
      case 'reveal-knowledge': {
        const { payload } = effect; const rank = { hidden: 0, rumor: 1, known: 2 }; const before = state.knowledge.visibilityByKey[payload.knowledgeKey] ?? 'hidden'
        if (rank[payload.visibility] < rank[before]) fail(((sfDetailP0103)=>new SfProjectCopyText("/source_20aa7a63d3ca3326e474ff74",`${sfDetailP0103}不能降低知识可见性`,{p0:sfDetailP0103}))(sfCopyParameter(effect.key)))
        state.knowledge.visibilityByKey[payload.knowledgeKey] = payload.visibility
        const regionKey = modules.world.locations.find(location => location.key === state.map.currentLocationKey)!.regionKey
        state.knowledge.history.push({ kind: 'knowledge-revealed', targetKey: payload.knowledgeKey, sourceKey: effect.key, regionKey, worldMinute: state.time.worldMinute })
        state.knowledge.history = state.knowledge.history.slice(-modules.director.rules.historyLimit)
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_edc91b03850cce8b1e930976', `揭示知识:${p0}`, { p0 }))(sfCopyParameter(payload.knowledgeKey)), before, payload.visibility); break
      }
      case 'reveal-location': {
        const { payload } = effect; const before = state.map.locationKnowledgeByKey[payload.locationKey] ?? 'unknown'
        const rank = { unknown: 0, heard: 1, visited: 2, familiar: 3 }
        if (rank[before] < rank.heard) state.map.locationKnowledgeByKey[payload.locationKey] = 'heard'
        addUnique(state.map.revealedLocationKeys, payload.locationKey)
        const regionKey = modules.world.locations.find(location => location.key === payload.locationKey)!.regionKey
        if (rank[state.map.regionKnowledgeByKey[regionKey] ?? 'unknown'] < rank.heard) state.map.regionKnowledgeByKey[regionKey] = 'heard'
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_6833f26e732708dbe53fd6f4', `听说地点:${p0}`, { p0 }))(sfCopyParameter(payload.locationKey)), before, state.map.locationKnowledgeByKey[payload.locationKey]); break
      }
      case 'unlock-fast-travel': {
        const { payload } = effect; const before = state.map.unlockedFastTravelPointKeys.includes(payload.fastTravelPointKey)
        const point = modules.world.fastTravelPoints.find(candidate => candidate.key === payload.fastTravelPointKey)!
        const knowledge = state.map.locationKnowledgeByKey[point.locationKey] ?? 'unknown'
        if (knowledge !== 'visited' && knowledge !== 'familiar') fail(((sfDetailP0104)=>new SfProjectCopyText("/source_cd12a266b781fbe0fd593657",`${sfDetailP0104}不能解锁尚未到访地点的快速旅行点`,{p0:sfDetailP0104}))(sfCopyParameter(effect.key)))
        addUnique(state.map.unlockedFastTravelPointKeys, payload.fastTravelPointKey); record(changes, effect, ((p0) => new SfProjectCopyText('/source_85245223725b45f43909ffde', `解锁快速旅行:${p0}`, { p0 }))(sfCopyParameter(payload.fastTravelPointKey)), before, true); break
      }
      case 'enter-location': {
        const { payload } = effect; const before = state.map.currentLocationKey
        if (state.map.travel && state.map.travel.destinationLocationKey !== payload.locationKey) fail(((sfDetailP0105)=>new SfProjectCopyText("/source_d8948b0b47c1ea677ab51ddb",`${sfDetailP0105}到达地点与进行中旅行不一致`,{p0:sfDetailP0105}))(sfCopyParameter(effect.key)))
        state.map.currentLocationKey = payload.locationKey; state.map.travel = null; addUnique(state.map.revealedLocationKeys, payload.locationKey)
        state.map.locationKnowledgeByKey[payload.locationKey] = 'visited'
        const regionKey = modules.world.locations.find(location => location.key === payload.locationKey)!.regionKey
        const rank = { unknown: 0, heard: 1, visited: 2, familiar: 3 }
        if (rank[state.map.regionKnowledgeByKey[regionKey] ?? 'unknown'] < rank.visited) state.map.regionKnowledgeByKey[regionKey] = 'visited'
        modules.world.fastTravelPoints.filter(point => point.locationKey === payload.locationKey).forEach(point => addUnique(state.map.unlockedFastTravelPointKeys, point.key))
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_28a31d34777fcb19c59c36c0', `进入地点:${p0}`, { p0 }))(sfCopyParameter(payload.locationKey)), before, payload.locationKey); break
      }
      case 'start-travel': {
        const { payload } = effect
        if (state.map.travel) fail(((sfDetailP0106)=>new SfProjectCopyText("/source_b02291730e9ad3d77fdfa9e8",`${sfDetailP0106}已有进行中的旅行`,{p0:sfDetailP0106}))(sfCopyParameter(effect.key)))
        const edge = modules.world.edges.find(candidate => candidate.key === payload.edgeKey)!
        if (!state.map.openEdgeKeys.includes(payload.edgeKey)) fail(((sfDetailP0107)=>new SfProjectCopyText("/source_f56fdef89cb287a2d7245fb3",`${sfDetailP0107}道路当前未开放`,{p0:sfDetailP0107}))(sfCopyParameter(effect.key)))
        const directionAllowed = edge.fromLocationKey === state.map.currentLocationKey && edge.toLocationKey === payload.destinationLocationKey
          || edge.bidirectional && edge.toLocationKey === state.map.currentLocationKey && edge.fromLocationKey === payload.destinationLocationKey
        if (!directionAllowed) fail(((sfDetailP0108)=>new SfProjectCopyText("/source_465eaa0439c4ba9bb29c8da0",`${sfDetailP0108}旅行端点或方向无效`,{p0:sfDetailP0108}))(sfCopyParameter(effect.key)))
        const before = state.map.travel; state.map.travel = { edgeKey: payload.edgeKey, destinationLocationKey: payload.destinationLocationKey }
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_93584d1a24d542f72a945bac', `开始旅行:${p0}`, { p0 }))(sfCopyParameter(payload.edgeKey)), before, state.map.travel); break
      }
      case 'fast-travel': {
        const fastTravelAuthorization = authorization as TextOpenWorldFastTravelAuthorizationV1
        const before = { locationKey: state.map.currentLocationKey, worldMinute: state.time.worldMinute, travel: state.map.travel }
        state.map.currentLocationKey = fastTravelAuthorization.destinationLocationKey
        state.map.travel = null
        state.time.worldMinute += fastTravelAuthorization.travelMinutes
        state.map.locationKnowledgeByKey[fastTravelAuthorization.destinationLocationKey] = 'visited'
        addUnique(state.map.revealedLocationKeys, fastTravelAuthorization.destinationLocationKey)
        const regionKey = modules.world.locations.find(location => location.key === fastTravelAuthorization.destinationLocationKey)!.regionKey
        const rank = { unknown: 0, heard: 1, visited: 2, familiar: 3 }
        if (rank[state.map.regionKnowledgeByKey[regionKey] ?? 'unknown'] < rank.visited) state.map.regionKnowledgeByKey[regionKey] = 'visited'
        record(changes, effect, ((p0, p1) => new SfProjectCopyText('/source_cf2cda96e6893e78ee5f1768', `快速旅行到:${p0}，耗时${p1}分钟`, { p0, p1 }))(sfCopyParameter(fastTravelAuthorization.destinationLocationKey), sfCopyParameter(fastTravelAuthorization.travelMinutes)), before, {
          locationKey: state.map.currentLocationKey, worldMinute: state.time.worldMinute, travel: state.map.travel,
        })
        break
      }
      case 'advance-time': {
        const { payload } = effect; const before = state.time.worldMinute; const after = before + payload.minutes
        if (!Number.isSafeInteger(after)) fail(((sfDetailP0109)=>new SfProjectCopyText("/source_7f41a557202bcdb27dca90e3",`${sfDetailP0109}世界时间溢出`,{p0:sfDetailP0109}))(sfCopyParameter(effect.key)))
        state.time.worldMinute = after; record(changes, effect, ((p0) => new SfProjectCopyText('/source_6064426689849f3e2b074688', `时间推进${p0}分钟`, { p0 }))(sfCopyParameter(payload.minutes)), before, after); break
      }
      case 'settle-weather': {
        const weatherAuthorization = authorization as TextOpenWorldWeatherSettlementAuthorizationV1
        const before = { epoch: state.time.lastWeatherSettlementEpoch, weatherByRegionKey: structuredClone(state.time.currentWeatherByRegionKey) }
        weatherAuthorization.changes.forEach(change => { state.time.currentWeatherByRegionKey[change.regionKey] = change.toWeatherKey })
        state.time.lastWeatherSettlementEpoch = weatherAuthorization.weatherEpoch
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_3d7b3f79f263ada9bed8726f', `结算天气周期:${p0}`, { p0 }))(sfCopyParameter(weatherAuthorization.weatherEpoch)), before, {
          epoch: state.time.lastWeatherSettlementEpoch,
          weatherByRegionKey: state.time.currentWeatherByRegionKey,
        })
        break
      }
      case 'settle-actor-schedules': {
        const actorScheduleAuthorization = authorization as TextOpenWorldActorScheduleSettlementAuthorizationV1
        const before = {
          settlementWorldMinute: state.time.lastActorScheduleSettlementWorldMinute,
          actors: Object.fromEntries(actorScheduleAuthorization.changes.map(change => [change.actorKey, structuredClone(state.actors[change.actorKey])])),
        }
        actorScheduleAuthorization.changes.forEach(change => {
          const actor = state.actors[change.actorKey]
          actor.locationKey = change.toLocationKey
          actor.scheduleState = change.toScheduleState
        })
        state.time.lastActorScheduleSettlementWorldMinute = actorScheduleAuthorization.toSettlementWorldMinute
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_e88123e61d07f4abb7bec415', `结算角色日程:${p0}`, { p0 }))(sfCopyParameter(actorScheduleAuthorization.timePeriodKey)), before, {
          settlementWorldMinute: state.time.lastActorScheduleSettlementWorldMinute,
          actors: Object.fromEntries(actorScheduleAuthorization.changes.map(change => [change.actorKey, structuredClone(state.actors[change.actorKey])])),
        })
        break
      }
      case 'start-combat': {
        const { payload } = effect; if (state.player.health <= 0) fail(((sfDetailP0110)=>new SfProjectCopyText("/source_937356d7eb243875a2e7eadd",`${sfDetailP0110}战败玩家不能开始战斗`,{p0:sfDetailP0110}))(sfCopyParameter(effect.key))); if (state.combat?.status === 'active') fail(((sfDetailP0111)=>new SfProjectCopyText("/source_cd684b2196b4a409769d2f7d",`${sfDetailP0111}已有进行中的战斗`,{p0:sfDetailP0111}))(sfCopyParameter(effect.key)))
        const before = state.combat; state.combat = { encounterKey: payload.encounterKey, status: 'active' }
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_9afb47d99f14985b59b4a397', `开始战斗:${p0}`, { p0 }))(sfCopyParameter(payload.encounterKey)), before, state.combat); break
      }
      case 'initialize-combat': {
        const before = state.combat
        state.combat = combatState.initialize({ state, encounterKey: effect.payload.encounterKey, instanceKey: claimKey })
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_56438209653e6369e720c70a', `初始化战斗:${p0}`, { p0 }))(sfCopyParameter(effect.payload.encounterKey)), before, state.combat); break
      }
      case 'resolve-combat': {
        const { payload } = effect; if (!state.combat || state.combat.status !== 'active' || state.combat.encounterKey !== payload.encounterKey) fail(((sfDetailP0112)=>new SfProjectCopyText("/source_9ef1d6c5f55fbcd352be6d2a",`${sfDetailP0112}没有对应的active战斗`,{p0:sfDetailP0112}))(sfCopyParameter(effect.key)))
        if ('version' in state.combat) fail(((sfDetailP0113)=>new SfProjectCopyText("/source_6d7bbd34498770542ff9604f",`${sfDetailP0113}不能结算Combat v2战斗`,{p0:sfDetailP0113}))(sfCopyParameter(effect.key)))
        const before = { status: state.combat.status, health: state.player.health }; state.combat.status = payload.outcome
        if (payload.outcome === 'defeat') state.player.health = 0
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_cfef512218891adad60f1bba', `战斗结果:${p0}`, { p0 }))(sfCopyParameter(payload.outcome)), before, { status: payload.outcome, health: state.player.health }); break
      }
      case 'settle-combat-state': {
        if (authorization?.kind !== 'combat-transition') fail(((sfDetailP0114)=>new SfProjectCopyText("/source_a4b17aee479a06fe8fd5f2fb",`${sfDetailP0114}缺少CombatTransition授权`,{p0:sfDetailP0114}))(sfCopyParameter(effect.key)))
        const before = { combat: structuredClone(state.combat), health: state.player.health, statusKeys: [...state.player.statusKeys] }
        state.combat = combatState.applyAuthorization({ state, authorization })
        if (authorization.afterStatus === 'defeat') state.player.health = 0
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_071ceba9fa3950b25675da61', `战斗阶段:${p0}`, { p0 }))(sfCopyParameter(authorization.intent)), before, { combat: state.combat, health: state.player.health, statusKeys: [...state.player.statusKeys] }); break
      }
      case 'perform-combat-action': {
        if (authorization?.kind !== 'combat-action') fail(((sfDetailP0115)=>new SfProjectCopyText("/source_da13fbb89f047f4262915fa7",`${sfDetailP0115}缺少CombatAction授权`,{p0:sfDetailP0115}))(sfCopyParameter(effect.key)))
        const before = {
          combat: structuredClone(state.combat),
          ...(modules.actions.version >= 17 ? { health: state.player.health } : {}),
          skillResource: state.player.skillResource,
        }
        state.combat = combatActions.applyAuthorization({ beforeState: stateValue, state, authorization })
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_738a5c80742c34541f258b55', `战斗行动:${p0}`, { p0 }))(sfCopyParameter(authorization.actionKind)), before, {
          combat: state.combat,
          ...(modules.actions.version >= 17 ? { health: state.player.health } : {}),
          skillResource: state.player.skillResource,
        }); break
      }
      case 'perform-crafting': {
        if (authorization?.kind !== 'crafting') fail(((sfDetailP0116)=>new SfProjectCopyText("/source_7e3a228bd078c2657fd5a072",`${sfDetailP0116}缺少Crafting授权`,{p0:sfDetailP0116}))(sfCopyParameter(effect.key)))
        const before = {
          worldMinute: state.time.worldMinute,
          ingredients: Object.fromEntries(authorization.ingredients.map(item => [item.itemKey, item.beforeQuantity])),
          outputs: Object.fromEntries(authorization.outputs.map(item => [item.itemKey, item.beforeQuantity])),
        }
        crafting.applyAuthorization({ beforeState: stateValue, state, authorization, claimKey, effectKey: effect.key })
        record(changes, effect, ((p0, p1) => new SfProjectCopyText('/source_7ab5b5a93317a8e4359f7f18', `制作:${p0}×${p1}`, { p0, p1 }))(sfCopyParameter(authorization.recipeKey), sfCopyParameter(authorization.quantity)), before, {
          worldMinute: state.time.worldMinute,
          ingredients: Object.fromEntries(authorization.ingredients.map(item => [item.itemKey, item.afterQuantity])),
          outputs: Object.fromEntries(authorization.outputs.map(item => [item.itemKey, item.afterQuantity])),
        })
        break
      }
      case 'prove-purchase': {
        if (authorization?.kind !== 'transaction' || authorization.transactionKind !== 'buy') fail(((sfDetailP0117)=>new SfProjectCopyText("/source_33c30d9cd028d451b4761871",`${sfDetailP0117}缺少购买授权`,{p0:sfDetailP0117}))(sfCopyParameter(effect.key)))
        const flagKey = `flag.fulfillment.purchase.${authorization.vendorKey}.${authorization.itemKey}`
        const before = state.world.flags[flagKey] ?? null
        state.world.flags[flagKey] = true
        record(changes, effect, ((p0, p1) => new SfProjectCopyText('/source_c43db47dda12418186508d84', `购买证据:${p0}:${p1}`, { p0, p1 }))(sfCopyParameter(authorization.vendorKey), sfCopyParameter(authorization.itemKey)), before, true)
        break
      }
      case 'perform-transaction': {
        if (authorization?.kind !== 'transaction') fail(((sfDetailP0118)=>new SfProjectCopyText("/source_a30277ee165fa3427b0dbbe1",`${sfDetailP0118}缺少Transaction授权`,{p0:sfDetailP0118}))(sfCopyParameter(effect.key)))
        const before = {
          currency: authorization.before.currency,
          playerItemQuantity: authorization.before.playerItemQuantity,
          vendorStockQuantity: authorization.before.vendorStockQuantity,
        }
        economy.applyAuthorization({ beforeState: stateValue, state, authorization, claimKey, effectKey: effect.key })
        record(changes, effect, `${authorization.transactionKind === 'buy' ? new SfProjectCopyText('/source_cc6f86bd41a680f6c7d5a9de', '购买') : new SfProjectCopyText('/source_75c59b86251bed2bc66b1736', '出售')}:${authorization.itemKey}×${authorization.quantity}`, before, structuredClone(authorization.after))
        break
      }
      case 'settle-director': {
        if (authorization?.kind !== 'director-settlement') fail(((sfDetailP0119)=>new SfProjectCopyText("/source_2ff88c5f2900457f9cb9841b",`${sfDetailP0119}缺少Director授权`,{p0:sfDetailP0119}))(sfCopyParameter(effect.key)))
        const before = { director: structuredClone(state.director), world: structuredClone(state.world), quests: structuredClone(state.quests), knowledge: structuredClone(state.knowledge) }
        director.applyAuthorization({ state, authorization: authorization as TextOpenWorldDirectorSettlementAuthorizationV1 })
        record(changes, effect, ((p0, p1) => new SfProjectCopyText('/source_cb32fd3cab95b632b003af8f', `Director结算:${p0}:${p1}`, { p0, p1 }))(sfCopyParameter(authorization.trigger), sfCopyParameter(authorization.selection.outcomeKind)), before, {
          director: state.director, world: state.world, quests: state.quests, knowledge: state.knowledge,
        })
        break
      }
      case 'rest': {
        const { payload } = effect
        if (state.player.health <= 0 || state.combat?.status === 'active' || state.combat?.status === 'defeat') fail(((sfDetailP0120)=>new SfProjectCopyText("/source_a4870e60d202a8e59b223b88",`${sfDetailP0120}当前不能休息`,{p0:sfDetailP0120}))(sfCopyParameter(effect.key)))
        const before = { health: state.player.health, skillResource: state.player.skillResource, statusKeys: [...state.player.statusKeys] }
        state.player.health = Math.max(state.player.health, Math.ceil(state.player.maximumHealth * payload.healthRatio))
        state.player.skillResource = Math.max(state.player.skillResource, Math.ceil(state.player.maximumSkillResource * payload.skillResourceRatio))
        if (payload.clearHarmfulStatuses) {
          const harmful = new Set(modules.progression.statuses.filter(status => status.polarity === 'harmful').map(status => status.key))
          state.player.statusKeys = state.player.statusKeys.filter(statusKey => !harmful.has(statusKey))
        }
        record(changes, effect, new SfProjectCopyText('/source_3f02441c4cef1645bce535e5', '休息恢复玩家状态'), before, { health: state.player.health, skillResource: state.player.skillResource, statusKeys: [...state.player.statusKeys] }); break
      }
      case 'respawn': {
        const { payload } = effect; if (state.combat?.status !== 'defeat') fail(((sfDetailP0121)=>new SfProjectCopyText("/source_45756c67391537d8e885c2ea",`${sfDetailP0121}只能在战败后复活`,{p0:sfDetailP0121}))(sfCopyParameter(effect.key)))
        if (!state.map.unlockedFastTravelPointKeys.includes(payload.fastTravelPointKey)) fail(((sfDetailP0122)=>new SfProjectCopyText("/source_98fd4dede4a4fd5a825c0e59",`${sfDetailP0122}复活点尚未解锁`,{p0:sfDetailP0122}))(sfCopyParameter(effect.key)))
        const point = modules.world.fastTravelPoints.find(candidate => candidate.key === payload.fastTravelPointKey)!
        const before = { health: state.player.health, locationKey: state.map.currentLocationKey, combat: state.combat }
        state.player.health = Math.max(1, Math.ceil(state.player.maximumHealth * payload.healthRatio)); state.player.skillResource = state.player.maximumSkillResource
        const harmful = new Set(modules.progression.statuses.filter(status => status.polarity === 'harmful').map(status => status.key))
        state.player.statusKeys = state.player.statusKeys.filter(statusKey => !harmful.has(statusKey))
        state.map.currentLocationKey = point.locationKey; state.map.travel = null; state.combat = null; addUnique(state.map.revealedLocationKeys, point.locationKey)
        state.map.locationKnowledgeByKey[point.locationKey] = 'visited'
        const regionKey = modules.world.locations.find(location => location.key === point.locationKey)!.regionKey; state.map.regionKnowledgeByKey[regionKey] = 'visited'
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_b6b90d95ce68189a6a5bbc0d', `在${p0}复活`, { p0 }))(sfCopyParameter(point.locationKey)), before, { health: state.player.health, skillResource: state.player.skillResource, statusKeys: state.player.statusKeys, locationKey: state.map.currentLocationKey, combat: null }); break
      }
      case 'change-actor-state': {
        const preview = actorLifecycle.preview({ state, effect })
        state.actors[effect.payload.actorKey] = preview.after
        record(changes, effect, ((p0, p1) => new SfProjectCopyText('/source_448e95e19ce654ba9965a9d1', `更新Actor:${p0}(${p1})`, { p0, p1 }))(sfCopyParameter(effect.payload.actorKey), sfCopyParameter(effect.payload.cause)), preview.before, preview.after); break
      }
      case 'change-region-state': {
        const { payload } = effect; const before = state.world.regionStateByKey[payload.regionKey] ?? null
        state.world.regionStateByKey[payload.regionKey] = payload.state; record(changes, effect, ((p0) => new SfProjectCopyText('/source_66d38048f30c62abb4b716d7', `地区状态:${p0}`, { p0 }))(sfCopyParameter(payload.regionKey)), before, payload.state); break
      }
      case 'set-world-flag': {
        const { payload } = effect; const before = Object.prototype.hasOwnProperty.call(state.world.flags, payload.flagKey) ? state.world.flags[payload.flagKey] : null
        state.world.flags[payload.flagKey] = payload.value; record(changes, effect, ((p0) => new SfProjectCopyText('/source_1e58a288c44b467cc460a4fd', `世界标记:${p0}`, { p0 }))(sfCopyParameter(payload.flagKey)), before, payload.value); break
      }
      case 'earn-achievement': {
        const { payload } = effect; const before = state.knowledge.earnedAchievementKeys.includes(payload.achievementKey)
        if (before) fail(((sfDetailP0123)=>new SfProjectCopyText("/source_3d3612ee5e3b9491fdd5862d",`${sfDetailP0123}不能重复获得已有成就`,{p0:sfDetailP0123}))(sfCopyParameter(effect.key)))
        addUnique(state.knowledge.earnedAchievementKeys, payload.achievementKey)
        const regionKey = modules.world.locations.find(location => location.key === state.map.currentLocationKey)!.regionKey
        state.knowledge.history.push({ kind: 'achievement-earned', targetKey: payload.achievementKey, sourceKey: effect.key, regionKey, worldMinute: state.time.worldMinute })
        state.knowledge.history = state.knowledge.history.slice(-modules.director.rules.historyLimit)
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_f89db9f03d6d842ef35fa03e', `获得成就:${p0}`, { p0 }))(sfCopyParameter(payload.achievementKey)), before, true); break
      }
      case 'unlock-ending': {
        const { payload } = effect; const before = state.endings.unlockedKeys.includes(payload.endingKey)
        addUnique(state.endings.unlockedKeys, payload.endingKey); record(changes, effect, ((p0) => new SfProjectCopyText('/source_b81c6f6ccf4d737d3130896f', `解锁结局:${p0}`, { p0 }))(sfCopyParameter(payload.endingKey)), before, true); break
      }
      case 'reach-ending': {
        const { payload } = effect; if (!state.endings.unlockedKeys.includes(payload.endingKey) || state.endings.reachedKey != null) fail(((sfDetailP0124)=>new SfProjectCopyText("/source_2049a65776aec65a0fbc667e",`${sfDetailP0124}结局不可到达`,{p0:sfDetailP0124}))(sfCopyParameter(effect.key)))
        const before = state.endings.reachedKey; state.endings.reachedKey = payload.endingKey
        record(changes, effect, ((p0) => new SfProjectCopyText('/source_4c39c9d0123465a63e402d02', `到达结局:${p0}`, { p0 }))(sfCopyParameter(payload.endingKey)), before, payload.endingKey); break
      }
    }
  }
  state.appliedClaimKeys.push(claimKey); validateTextOpenWorldEffectStateV1(state, modules)
  return { state, changes }
}

function planBody(plan: Omit<TextOpenWorldEffectPlanV1, 'planHash'>) { return plan }

/** Synchronous event replay; cryptographic plan verification is performed by the event protocol before persistence/import. */
export function applyTextOpenWorldEffectPlanForReplayV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
  state: TextOpenWorldEffectStateV1,
  plan: TextOpenWorldEffectPlanV1,
): { state: TextOpenWorldEffectStateV1; changes: TextOpenWorldEffectChangeV1[] } {
  if (plan.schema !== 'storyforge.text-open-world.effect-plan' || plan.version !== 1) fail(new SfProjectCopyText("/source_a137af797556ab602def0790",'EffectPlan schema/version无效'))
  const modules = parseTextOpenWorldModulesV1(value); const refs = references(modules)
  const questTransitions = createTextOpenWorldQuestTransitionCatalogV1(value)
  const objectives = createTextOpenWorldObjectiveCatalogV1(value)
  const tracking = createTextOpenWorldQuestTrackingCatalogV1(value)
  const fastTravel = createTextOpenWorldFastTravelCatalogV1(value, modules)
  const weather = createTextOpenWorldWeatherCatalogV1(value, modules)
  const actorSchedules = createTextOpenWorldActorScheduleCatalogV1(value, modules)
  const actorLifecycle = createTextOpenWorldActorLifecycleCatalogV1(value, modules)
  const crime = createTextOpenWorldCrimeCatalogV1(value, modules)
  const combatState = createTextOpenWorldCombatStateMachineV1(value, modules)
  const combatActions = createTextOpenWorldCombatActionCatalogV1(value, modules)
  const crafting = createTextOpenWorldCraftingCatalogV1(value, modules)
  const economy = createTextOpenWorldEconomyCatalogV1(value, modules)
  const director = createTextOpenWorldDirectorCatalogV1(value, modules)
  const definitions = modules.actions.effects.map((item, index) => parseDefinition(item, refs, `effects[${index}]`))
  const byKey = new Map(definitions.map(item => [item.key, item]))
  const canonical = plan.effectKeys.map(effectKey => byKey.get(effectKey) ?? fail(((sfDetailP0125)=>new SfProjectCopyText("/source_215864b6b937f86e858ff38e",`Effect不存在:${sfDetailP0125}`,{p0:sfDetailP0125}))(sfCopyParameter(effectKey))))
  if (canonicalProductProductionJsonV2(canonical) !== canonicalProductProductionJsonV2(plan.effects)) fail(new SfProjectCopyText("/source_23ad2f04408a73ce75730c12",'EffectPlan定义与Release不一致'))
  const applied = applyDefinitions(state, canonical, plan.claimKey, modules, plan.authorization, questTransitions, objectives, tracking, fastTravel, weather, actorSchedules, actorLifecycle, crime, combatState, combatActions, crafting, economy, director)
  if (canonicalProductProductionJsonV2(applied.changes) !== canonicalProductProductionJsonV2(plan.previewChanges)) fail(new SfProjectCopyText("/source_8e11101e3c2571efecb2bc44",'EffectPlan重放变化与预演不一致'))
  return applied
}

export interface TextOpenWorldEffectCatalogV1 {
  list(): TextOpenWorldEffectDefinitionV1[]
  get(effectKey: string): TextOpenWorldEffectDefinitionV1 | null
  plan(input: { effectKeys: string[]; claimKey: string; state: TextOpenWorldEffectStateV1; authorization?: TextOpenWorldEffectPlanV1['authorization'] }): Promise<TextOpenWorldEffectPlanV1>
  apply(input: { plan: TextOpenWorldEffectPlanV1; state: TextOpenWorldEffectStateV1 }): Promise<{ state: TextOpenWorldEffectStateV1; receipt: TextOpenWorldEffectReceiptV1 }>
}

export function createTextOpenWorldEffectCatalogV1(value: TextOpenWorldRuntimePackageV1 | string | unknown): TextOpenWorldEffectCatalogV1 {
  const modules = parseTextOpenWorldModulesV1(value); const refs = references(modules)
  const questTransitions = createTextOpenWorldQuestTransitionCatalogV1(value)
  const objectives = createTextOpenWorldObjectiveCatalogV1(value)
  const tracking = createTextOpenWorldQuestTrackingCatalogV1(value)
  const fastTravel = createTextOpenWorldFastTravelCatalogV1(value, modules)
  const weather = createTextOpenWorldWeatherCatalogV1(value, modules)
  const actorSchedules = createTextOpenWorldActorScheduleCatalogV1(value, modules)
  const actorLifecycle = createTextOpenWorldActorLifecycleCatalogV1(value, modules)
  const crime = createTextOpenWorldCrimeCatalogV1(value, modules)
  const combatState = createTextOpenWorldCombatStateMachineV1(value, modules)
  const combatActions = createTextOpenWorldCombatActionCatalogV1(value, modules)
  const crafting = createTextOpenWorldCraftingCatalogV1(value, modules)
  const economy = createTextOpenWorldEconomyCatalogV1(value, modules)
  const director = createTextOpenWorldDirectorCatalogV1(value, modules)
  const definitions = modules.actions.effects.map((item, index) => parseDefinition(item, refs, `effects[${index}]`)); const byKey = new Map(definitions.map(item => [item.key, item])); const clone = <T>(item: T): T => structuredClone(item)
  const plan = async (input: { effectKeys: string[]; claimKey: string; state: TextOpenWorldEffectStateV1; authorization?: TextOpenWorldEffectPlanV1['authorization'] }): Promise<TextOpenWorldEffectPlanV1> => {
    const claimKey = key(input.claimKey, 'claimKey', CLAIM_KEY); if (!Array.isArray(input.effectKeys) || new Set(input.effectKeys).size !== input.effectKeys.length) fail(new SfProjectCopyText("/source_abdd4cfc64dc23bbedd17dae",'effectKeys必须是无重复数组'))
    const effects = input.effectKeys.map(effectKey => byKey.get(key(effectKey, 'effectKey')) ?? fail(((sfDetailP0126)=>new SfProjectCopyText("/source_215864b6b937f86e858ff38e",`Effect不存在:${sfDetailP0126}`,{p0:sfDetailP0126}))(sfCopyParameter(effectKey)))); const baseStateHash = await hashProductProductionValueV2(input.state); const preview = applyDefinitions(input.state, effects, claimKey, modules, input.authorization ?? null, questTransitions, objectives, tracking, fastTravel, weather, actorSchedules, actorLifecycle, crime, combatState, combatActions, crafting, economy, director); const resultingStateHash = await hashProductProductionValueV2(preview.state); const impactDomains = [...new Set([
      ...effects.flatMap(effect => effectDomains(effect.operation)),
      ...(canonicalProductProductionJsonV2(input.state.director) !== canonicalProductProductionJsonV2(preview.state.director)
        ? ['director' as const]
        : []),
    ])]
    const body: Omit<TextOpenWorldEffectPlanV1, 'planHash'> = {
      schema: 'storyforge.text-open-world.effect-plan', version: 1, claimKey, baseStateHash, resultingStateHash,
      effectKeys: [...input.effectKeys], effects: clone(effects), authorization: clone(input.authorization ?? null),
      impactDomains, previewChanges: clone(preview.changes),
    }
    return { ...body, planHash: await hashProductProductionValueV2(planBody(body)) }
  }
  return {
    list: () => clone(definitions),
    get: effectKey => { const found = byKey.get(key(effectKey, 'effectKey')); return found ? clone(found) : null },
    plan,
    apply: async input => {
      const { planHash, ...body } = input.plan
      if (!isSha256Hash(planHash) || await hashProductProductionValueV2(planBody(body)) !== planHash) fail(new SfProjectCopyText("/source_e03d1bd4b169b409d103dc20",'EffectPlan planHash无效'))
      const baseStateHash = await hashProductProductionValueV2(input.state); if (baseStateHash !== input.plan.baseStateHash) fail(new SfProjectCopyText("/source_5f67c1be60a185b10184a48f",'EffectPlan基线状态已变化'))
      const canonicalEffects = input.plan.effectKeys.map(effectKey => byKey.get(effectKey) ?? fail(((sfDetailP0127)=>new SfProjectCopyText("/source_215864b6b937f86e858ff38e",`Effect不存在:${sfDetailP0127}`,{p0:sfDetailP0127}))(sfCopyParameter(effectKey)))); if (canonicalProductProductionJsonV2(canonicalEffects) !== canonicalProductProductionJsonV2(input.plan.effects)) fail(new SfProjectCopyText("/source_23ad2f04408a73ce75730c12",'EffectPlan定义与Release不一致'))
      const applied = applyDefinitions(input.state, canonicalEffects, input.plan.claimKey, modules, input.plan.authorization, questTransitions, objectives, tracking, fastTravel, weather, actorSchedules, actorLifecycle, crime, combatState, combatActions, crafting, economy, director); const resultingStateHash = await hashProductProductionValueV2(applied.state)
      if (resultingStateHash !== input.plan.resultingStateHash || canonicalProductProductionJsonV2(applied.changes) !== canonicalProductProductionJsonV2(input.plan.previewChanges)) fail(new SfProjectCopyText("/source_45662217198b99b8fc269086",'EffectPlan预演与应用结果不一致'))
      return { state: applied.state, receipt: { schema: 'storyforge.text-open-world.effect-receipt', version: 1, claimKey: input.plan.claimKey, planHash: input.plan.planHash, baseStateHash, resultingStateHash, impactDomains: [...input.plan.impactDomains], changes: clone(applied.changes) } }
    },
  }
}
