import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldConditionDefinitionV1,
  TextOpenWorldConditionEvaluationContextV1,
  TextOpenWorldConditionEvaluationV1,
  TextOpenWorldConditionExpressionV1,
  TextOpenWorldNumberComparatorV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'

type Row = Record<string, unknown>
type ReferenceCatalog = ReturnType<typeof references>

const KEY = /^[a-z][a-z0-9._:-]{0,199}$/
const COMPARATORS: TextOpenWorldNumberComparatorV1[] = ['eq', 'neq', 'lt', 'lte', 'gt', 'gte']
const QUEST_STATUSES = ['locked', 'available', 'revealed', 'accepted', 'active', 'suspended', 'completed', 'failed', 'expired', 'abandoned', 'withdrawn'] as const
const MAX_DEPTH = 12
const MAX_NODES = 256
const MAX_GROUP_CHILDREN = 64

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_56f8954ed58dc096d8109214", `[text-open-world-condition] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function row(value: unknown, label: string | SfProjectCopyFragment): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Row
}
function exact(value: Row, fields: readonly string[], label: string | SfProjectCopyFragment) {
  const expected = [...fields].sort()
  const actual = Object.keys(value).sort()
  if (expected.length !== actual.length || expected.some((field, index) => field !== actual[index])) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_8525acdc7fe0ddd6ec4dbae5",`${sfDetailP02}字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}
function key(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !KEY.test(value)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_a6405a75094a2422bc24016c",`${sfDetailP03}不是稳定key`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}
function text(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 1000) fail(((sfDetailP04)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP04}无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return value.trim()
}
function bool(value: unknown, label: string | SfProjectCopyFragment): boolean { if (typeof value !== 'boolean') fail(((sfDetailP05)=>new SfProjectCopyText("/source_e09ce235f12089088468493c",`${sfDetailP05}必须是boolean`,{p0:sfDetailP05}))(sfCopyParameter(label))); return value }
function numberValue(value: unknown, label: string | SfProjectCopyFragment): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1_000_000_000_000) fail(((sfDetailP06)=>new SfProjectCopyText("/source_6689fe82d3b1de58344cef8c",`${sfDetailP06}必须是有限数值`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value
}
function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP07}无效`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return value as T
}
function ref(value: unknown, set: ReadonlySet<string>, label: string | SfProjectCopyFragment): string {
  const parsed = key(value, label)
  if (!set.has(parsed)) fail(((sfDetailP08,sfDetailP12)=>new SfProjectCopyText("/source_01b546dd498f192dbbbd2e91",`${sfDetailP08}引用不存在:${sfDetailP12}`,{p0:sfDetailP08,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(parsed)))
  return parsed
}
function scalar(value: unknown, label: string | SfProjectCopyFragment): string | number | boolean | null {
  if (value === null || typeof value === 'boolean') return value
  if (typeof value === 'number') return numberValue(value, label)
  if (typeof value === 'string' && value.length <= 1000) return value.normalize('NFC')
  fail(((sfDetailP09)=>new SfProjectCopyText("/source_20867ed5dcbb55cea6b35a8d",`${sfDetailP09}必须是JSON标量`,{p0:sfDetailP09}))(sfCopyParameter(label)))
}

function references(modules: TextOpenWorldParsedModulesV1) {
  const set = (items: Array<{ key: string }>) => new Set(items.map(item => item.key))
  return {
    actionEvidence: modules.actions.version >= 20, skills: set(modules.progression.skills),
    items: set(modules.items.items), recipes: set(modules.crafting.recipes), quests: set(modules.quests.quests),
    questStages: set(modules.quests.stages), objectives: set(modules.quests.objectives), locations: set(modules.world.locations),
    regions: set(modules.world.regions), travelPoints: set(modules.world.fastTravelPoints), edges: set(modules.world.edges),
    timePeriods: set(modules['time-weather'].timePeriods), weather: set(modules['time-weather'].weather),
    factions: set(modules.actors.factions), actors: set(modules.actors.actors), endings: set(modules.narrative.endings),
    knowledge: set(modules.knowledge.entries), rumors: set(modules.knowledge.rumors), achievements: set(modules.knowledge.achievements), statuses: set(modules.progression.statuses),
    questStageOwner: new Map(modules.quests.stages.map(item => [item.key, item.questKey])),
    questTypeByKey: new Map(modules.quests.quests.map(item => [item.key, item.type])),
    objectiveQuestOwner: new Map(modules.quests.objectives.map(objective => {
      const stage = modules.quests.stages.find(item => item.key === objective.stageKey)!
      return [objective.key, stage.questKey]
    })),
  }
}

function parseExpression(value: unknown, refs: ReferenceCatalog, depth: number, budget: { nodes: number }, label: string | SfProjectCopyFragment): TextOpenWorldConditionExpressionV1 {
  if (depth > MAX_DEPTH) fail(((sfDetailP010,sfDetailP13)=>new SfProjectCopyText("/source_2c3006e2afe3723dfb11637b",`${sfDetailP010}超过最大深度${sfDetailP13}`,{p0:sfDetailP010,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(MAX_DEPTH)))
  budget.nodes += 1
  if (budget.nodes > MAX_NODES) fail(((sfDetailP011,sfDetailP14)=>new SfProjectCopyText("/source_029f6ed0391273034c54c4cc",`${sfDetailP011}超过最大节点数${sfDetailP14}`,{p0:sfDetailP011,p1:sfDetailP14}))(sfCopyParameter(label),sfCopyParameter(MAX_NODES)))
  const parsed = row(value, label)
  const op = typeof parsed.op === 'string' ? parsed.op : fail(((sfDetailP012)=>new SfProjectCopyText("/source_479de95f438fc6c01822c025",`${sfDetailP012}.op无效`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  if (op === 'all' || op === 'any') {
    exact(parsed, ['op', 'conditions'], label)
    if (!Array.isArray(parsed.conditions) || parsed.conditions.length < 1 || parsed.conditions.length > MAX_GROUP_CHILDREN) fail(((sfDetailP013,sfDetailP15)=>new SfProjectCopyText("/source_fd01ef13a9a20ab4897ec2cb",`${sfDetailP013}.conditions必须包含1到${sfDetailP15}项`,{p0:sfDetailP013,p1:sfDetailP15}))(sfCopyParameter(label),sfCopyParameter(MAX_GROUP_CHILDREN)))
    return { op, conditions: parsed.conditions.map((item, index) => parseExpression(item, refs, depth + 1, budget, sfCopyPath(["",".conditions[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))) }
  }
  if (op === 'not') {
    exact(parsed, ['op', 'condition'], label)
    return { op, condition: parseExpression(parsed.condition, refs, depth + 1, budget, sfCopyPath(["",".condition"],[sfCopyParameter(label)])) }
  }
  if (op === 'player-skill') {
    if (!refs.actionEvidence) fail(new SfProjectCopyText("/source_f3b5974eb6ce88c2e19a1dd2",'旧Action模块不能声明已学技能证据'))
    exact(parsed, ['op', 'skillKey', 'known'], label)
    return { op, skillKey: ref(parsed.skillKey, refs.skills, sfCopyPath(["",".skillKey"],[sfCopyParameter(label)])), known: bool(parsed.known, sfCopyPath(["",".known"],[sfCopyParameter(label)])) }
  }
  if (op === 'player-number') {
    exact(parsed, ['op', 'field', 'comparator', 'value'], label)
    return { op, field: enumValue(parsed.field, ['level', 'experience', 'health', 'maximum-health', 'morality', 'power', 'vitality', 'agility'], sfCopyPath(["",".field"],[sfCopyParameter(label)])), comparator: enumValue(parsed.comparator, COMPARATORS, sfCopyPath(["",".comparator"],[sfCopyParameter(label)])), value: numberValue(parsed.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) }
  }
  if (op === 'player-status') {
    exact(parsed, ['op', 'statusKey', 'present'], label)
    return { op, statusKey: ref(parsed.statusKey, refs.statuses, sfCopyPath(["",".statusKey"],[sfCopyParameter(label)])), present: bool(parsed.present, sfCopyPath(["",".present"],[sfCopyParameter(label)])) }
  }
  if (op === 'player-resource-below-maximum') {
    exact(parsed, ['op', 'resource'], label)
    return { op, resource: enumValue(parsed.resource, ['health', 'skill-resource'], sfCopyPath(["",".resource"],[sfCopyParameter(label)])) }
  }
  if (op === 'inventory-quantity') {
    exact(parsed, ['op', 'itemKey', 'comparator', 'value'], label)
    return { op, itemKey: ref(parsed.itemKey, refs.items, sfCopyPath(["",".itemKey"],[sfCopyParameter(label)])), comparator: enumValue(parsed.comparator, COMPARATORS, sfCopyPath(["",".comparator"],[sfCopyParameter(label)])), value: numberValue(parsed.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) }
  }
  if (op === 'inventory-currency') {
    exact(parsed, ['op', 'comparator', 'value'], label)
    return { op, comparator: enumValue(parsed.comparator, COMPARATORS, sfCopyPath(["",".comparator"],[sfCopyParameter(label)])), value: numberValue(parsed.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) }
  }
  if (op === 'inventory-equipped') {
    exact(parsed, ['op', 'itemKey', 'equipped'], label)
    return { op, itemKey: ref(parsed.itemKey, refs.items, sfCopyPath(["",".itemKey"],[sfCopyParameter(label)])), equipped: bool(parsed.equipped, sfCopyPath(["",".equipped"],[sfCopyParameter(label)])) }
  }
  if (op === 'inventory-recipe-known') {
    exact(parsed, ['op', 'recipeKey', 'known'], label)
    return { op, recipeKey: ref(parsed.recipeKey, refs.recipes, sfCopyPath(["",".recipeKey"],[sfCopyParameter(label)])), known: bool(parsed.known, sfCopyPath(["",".known"],[sfCopyParameter(label)])) }
  }
  if (op === 'quest-status') {
    exact(parsed, ['op', 'questKey', 'statuses'], label)
    if (!Array.isArray(parsed.statuses) || parsed.statuses.length < 1 || parsed.statuses.length > QUEST_STATUSES.length) fail(((sfDetailP014)=>new SfProjectCopyText("/source_e2dc2b056ba58e141715e647",`${sfDetailP014}.statuses无效`,{p0:sfDetailP014}))(sfCopyParameter(label)))
    const statuses = parsed.statuses.map((item, index) => enumValue(item, QUEST_STATUSES, sfCopyPath(["",".statuses[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
    if (new Set(statuses).size !== statuses.length) fail(((sfDetailP015)=>new SfProjectCopyText("/source_40c1dd9e7b3ff15b41215bde",`${sfDetailP015}.statuses不能重复`,{p0:sfDetailP015}))(sfCopyParameter(label)))
    const questKey = ref(parsed.questKey, refs.quests, sfCopyPath(["",".questKey"],[sfCopyParameter(label)]))
    if (refs.questTypeByKey.get(questKey) === 'template') fail(((sfDetailP016)=>new SfProjectCopyText("/source_f4b9ee5e9cc02ca4c78ab516",`${sfDetailP016}不能以模板定义代替运行时任务实例`,{p0:sfDetailP016}))(sfCopyParameter(label)))
    return { op, questKey, statuses }
  }
  if (op === 'quest-stage') {
    exact(parsed, ['op', 'questKey', 'stageKey'], label)
    const questKey = ref(parsed.questKey, refs.quests, sfCopyPath(["",".questKey"],[sfCopyParameter(label)]))
    const stageKey = ref(parsed.stageKey, refs.questStages, sfCopyPath(["",".stageKey"],[sfCopyParameter(label)]))
    if (refs.questStageOwner.get(stageKey) !== questKey) fail(((sfDetailP017)=>new SfProjectCopyText("/source_6ee81173b1fd56745f2d45b4",`${sfDetailP017}.stageKey不属于questKey`,{p0:sfDetailP017}))(sfCopyParameter(label)))
    if (refs.questTypeByKey.get(questKey) === 'template') fail(((sfDetailP018)=>new SfProjectCopyText("/source_f4b9ee5e9cc02ca4c78ab516",`${sfDetailP018}不能以模板定义代替运行时任务实例`,{p0:sfDetailP018}))(sfCopyParameter(label)))
    return { op, questKey, stageKey }
  }
  if (op === 'quest-objective') {
    exact(parsed, ['op', 'objectiveKey', 'status'], label)
    const objectiveKey = ref(parsed.objectiveKey, refs.objectives, sfCopyPath(["",".objectiveKey"],[sfCopyParameter(label)]))
    if (refs.questTypeByKey.get(refs.objectiveQuestOwner.get(objectiveKey)!) === 'template') fail(((sfDetailP019)=>new SfProjectCopyText("/source_f4b9ee5e9cc02ca4c78ab516",`${sfDetailP019}不能以模板定义代替运行时任务实例`,{p0:sfDetailP019}))(sfCopyParameter(label)))
    return { op, objectiveKey, status: enumValue(parsed.status, ['inactive', 'active', 'completed', 'failed'], sfCopyPath(["",".status"],[sfCopyParameter(label)])) }
  }
  if (op === 'quest-result-tag') {
    exact(parsed, ['op', 'tag', 'present'], label)
    return { op, tag: key(parsed.tag, sfCopyPath(["",".tag"],[sfCopyParameter(label)])), present: bool(parsed.present, sfCopyPath(["",".present"],[sfCopyParameter(label)])) }
  }
  if (op === 'map-location') {
    exact(parsed, ['op', 'locationKey'], label)
    return { op, locationKey: ref(parsed.locationKey, refs.locations, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)])) }
  }
  if (op === 'map-location-knowledge') {
    exact(parsed, ['op', 'locationKey', 'minimum'], label)
    return { op, locationKey: ref(parsed.locationKey, refs.locations, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)])), minimum: enumValue(parsed.minimum, ['unknown', 'heard', 'visited', 'familiar'], sfCopyPath(["",".minimum"],[sfCopyParameter(label)])) }
  }
  if (op === 'map-region-knowledge') {
    exact(parsed, ['op', 'regionKey', 'minimum'], label)
    return { op, regionKey: ref(parsed.regionKey, refs.regions, sfCopyPath(["",".regionKey"],[sfCopyParameter(label)])), minimum: enumValue(parsed.minimum, ['unknown', 'heard', 'visited', 'familiar'], sfCopyPath(["",".minimum"],[sfCopyParameter(label)])) }
  }
  if (op === 'map-fast-travel') {
    exact(parsed, ['op', 'fastTravelPointKey', 'unlocked'], label)
    return { op, fastTravelPointKey: ref(parsed.fastTravelPointKey, refs.travelPoints, sfCopyPath(["",".fastTravelPointKey"],[sfCopyParameter(label)])), unlocked: bool(parsed.unlocked, sfCopyPath(["",".unlocked"],[sfCopyParameter(label)])) }
  }
  if (op === 'map-edge') {
    exact(parsed, ['op', 'edgeKey', 'open'], label)
    return { op, edgeKey: ref(parsed.edgeKey, refs.edges, sfCopyPath(["",".edgeKey"],[sfCopyParameter(label)])), open: bool(parsed.open, sfCopyPath(["",".open"],[sfCopyParameter(label)])) }
  }
  if (op === 'time-number') {
    exact(parsed, ['op', 'field', 'comparator', 'value'], label)
    return { op, field: enumValue(parsed.field, ['world-minute', 'day'], sfCopyPath(["",".field"],[sfCopyParameter(label)])), comparator: enumValue(parsed.comparator, COMPARATORS, sfCopyPath(["",".comparator"],[sfCopyParameter(label)])), value: numberValue(parsed.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) }
  }
  if (op === 'time-period') {
    exact(parsed, ['op', 'timePeriodKey'], label)
    return { op, timePeriodKey: ref(parsed.timePeriodKey, refs.timePeriods, sfCopyPath(["",".timePeriodKey"],[sfCopyParameter(label)])) }
  }
  if (op === 'time-weather') {
    exact(parsed, ['op', 'weatherKey'], label)
    return { op, weatherKey: ref(parsed.weatherKey, refs.weather, sfCopyPath(["",".weatherKey"],[sfCopyParameter(label)])) }
  }
  if (op === 'time-deadline') {
    exact(parsed, ['op', 'deadlineKey', 'relation'], label)
    return { op, deadlineKey: key(parsed.deadlineKey, sfCopyPath(["",".deadlineKey"],[sfCopyParameter(label)])), relation: enumValue(parsed.relation, ['before', 'at-or-before', 'after', 'at-or-after'], sfCopyPath(["",".relation"],[sfCopyParameter(label)])) }
  }
  if (op === 'relation-faction-affinity') {
    exact(parsed, ['op', 'factionKey', 'comparator', 'value'], label)
    return { op, factionKey: ref(parsed.factionKey, refs.factions, sfCopyPath(["",".factionKey"],[sfCopyParameter(label)])), comparator: enumValue(parsed.comparator, COMPARATORS, sfCopyPath(["",".comparator"],[sfCopyParameter(label)])), value: numberValue(parsed.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) }
  }
  if (op === 'relation-attitude') {
    exact(parsed, ['op', 'actorKey', 'attitude'], label)
    return { op, actorKey: ref(parsed.actorKey, refs.actors, sfCopyPath(["",".actorKey"],[sfCopyParameter(label)])), attitude: enumValue(parsed.attitude, ['bad', 'neutral', 'good'], sfCopyPath(["",".attitude"],[sfCopyParameter(label)])) }
  }
  if (op === 'relation-story-modifier') {
    exact(parsed, ['op', 'actorKey', 'comparator', 'value'], label)
    return { op, actorKey: ref(parsed.actorKey, refs.actors, sfCopyPath(["",".actorKey"],[sfCopyParameter(label)])), comparator: enumValue(parsed.comparator, COMPARATORS, sfCopyPath(["",".comparator"],[sfCopyParameter(label)])), value: numberValue(parsed.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) }
  }
  if (op === 'actor-boolean') {
    exact(parsed, ['op', 'actorKey', 'field', 'value'], label)
    return { op, actorKey: ref(parsed.actorKey, refs.actors, sfCopyPath(["",".actorKey"],[sfCopyParameter(label)])), field: enumValue(parsed.field, ['present', 'alive', 'protected'], sfCopyPath(["",".field"],[sfCopyParameter(label)])), value: bool(parsed.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) }
  }
  if (op === 'actor-schedule') {
    exact(parsed, ['op', 'actorKey', 'state'], label)
    return { op, actorKey: ref(parsed.actorKey, refs.actors, sfCopyPath(["",".actorKey"],[sfCopyParameter(label)])), state: text(parsed.state, sfCopyPath(["",".state"],[sfCopyParameter(label)])) }
  }
  if (op === 'world-flag') {
    exact(parsed, ['op', 'flagKey', 'value'], label)
    return { op, flagKey: key(parsed.flagKey, sfCopyPath(["",".flagKey"],[sfCopyParameter(label)])), value: scalar(parsed.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) }
  }
  if (op === 'world-region-pressure') {
    exact(parsed, ['op', 'regionKey', 'comparator', 'value'], label)
    return { op, regionKey: ref(parsed.regionKey, refs.regions, sfCopyPath(["",".regionKey"],[sfCopyParameter(label)])), comparator: enumValue(parsed.comparator, COMPARATORS, sfCopyPath(["",".comparator"],[sfCopyParameter(label)])), value: numberValue(parsed.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) }
  }
  if (op === 'world-faction-state') {
    exact(parsed, ['op', 'factionKey', 'state'], label)
    return { op, factionKey: ref(parsed.factionKey, refs.factions, sfCopyPath(["",".factionKey"],[sfCopyParameter(label)])), state: text(parsed.state, sfCopyPath(["",".state"],[sfCopyParameter(label)])) }
  }
  if (op === 'world-ending-eligible') {
    exact(parsed, ['op', 'endingKey', 'eligible'], label)
    return { op, endingKey: ref(parsed.endingKey, refs.endings, sfCopyPath(["",".endingKey"],[sfCopyParameter(label)])), eligible: bool(parsed.eligible, sfCopyPath(["",".eligible"],[sfCopyParameter(label)])) }
  }
  if (op === 'knowledge-visibility') {
    exact(parsed, ['op', 'knowledgeKey', 'minimum'], label)
    return { op, knowledgeKey: ref(parsed.knowledgeKey, refs.knowledge, sfCopyPath(["",".knowledgeKey"],[sfCopyParameter(label)])), minimum: enumValue(parsed.minimum, ['hidden', 'rumor', 'known'], sfCopyPath(["",".minimum"],[sfCopyParameter(label)])) }
  }
  if (op === 'knowledge-rumor-read') {
    exact(parsed, ['op', 'rumorKey', 'read'], label)
    return { op, rumorKey: ref(parsed.rumorKey, refs.rumors, sfCopyPath(["",".rumorKey"],[sfCopyParameter(label)])), read: bool(parsed.read, sfCopyPath(["",".read"],[sfCopyParameter(label)])) }
  }
  if (op === 'knowledge-achievement') {
    exact(parsed, ['op', 'achievementKey', 'earned'], label)
    return { op, achievementKey: ref(parsed.achievementKey, refs.achievements, sfCopyPath(["",".achievementKey"],[sfCopyParameter(label)])), earned: bool(parsed.earned, sfCopyPath(["",".earned"],[sfCopyParameter(label)])) }
  }
  fail(((sfDetailP020,sfDetailP16)=>new SfProjectCopyText("/source_9f6a7dadb375ce9c29b2672e",`${sfDetailP020}.op不在白名单:${sfDetailP16}`,{p0:sfDetailP020,p1:sfDetailP16}))(sfCopyParameter(label),sfCopyParameter(op)))
}

function compare(actual: number, comparator: TextOpenWorldNumberComparatorV1, expected: number): boolean {
  if (!Number.isFinite(actual)) return false
  if (comparator === 'eq') return actual === expected
  if (comparator === 'neq') return actual !== expected
  if (comparator === 'lt') return actual < expected
  if (comparator === 'lte') return actual <= expected
  if (comparator === 'gt') return actual > expected
  return actual >= expected
}

function evaluate(expression: TextOpenWorldConditionExpressionV1, context: TextOpenWorldConditionEvaluationContextV1): boolean {
  switch (expression.op) {
    case 'all': return expression.conditions.every(item => evaluate(item, context))
    case 'any': return expression.conditions.some(item => evaluate(item, context))
    case 'not': return !evaluate(expression.condition, context)
    case 'player-number': {
      const values = {
        level: context.player.level, experience: context.player.experience, health: context.player.health,
        'maximum-health': context.player.maximumHealth, morality: context.player.morality,
        power: context.player.attributes.power, vitality: context.player.attributes.vitality, agility: context.player.attributes.agility,
      }
      return compare(values[expression.field], expression.comparator, expression.value)
    }
    case 'player-skill': return (context.player.learnedSkillKeys ?? []).includes(expression.skillKey) === expression.known
    case 'player-status': return context.player.statusKeys.includes(expression.statusKey) === expression.present
    case 'player-resource-below-maximum': return expression.resource === 'health'
      ? context.player.health < context.player.maximumHealth
      : context.player.skillResource < context.player.maximumSkillResource
    case 'inventory-quantity': return compare(context.inventory.itemQuantities[expression.itemKey] ?? 0, expression.comparator, expression.value)
    case 'inventory-currency': return compare(context.inventory.currency, expression.comparator, expression.value)
    case 'inventory-equipped': return context.inventory.equippedItemKeys.includes(expression.itemKey) === expression.equipped
    case 'inventory-recipe-known': return context.inventory.knownRecipeKeys.includes(expression.recipeKey) === expression.known
    case 'quest-status': return expression.statuses.includes(context.quests.statusByQuestKey[expression.questKey] ?? 'locked')
    case 'quest-stage': return context.quests.stageByQuestKey[expression.questKey] === expression.stageKey
    case 'quest-objective': return (context.quests.objectiveStatusByKey[expression.objectiveKey] ?? 'inactive') === expression.status
    case 'quest-result-tag': return context.quests.resultTags.includes(expression.tag) === expression.present
    case 'map-location': return context.map.currentLocationKey === expression.locationKey
    case 'map-location-knowledge': {
      const rank = { unknown: 0, heard: 1, visited: 2, familiar: 3 }
      return rank[context.map.locationKnowledgeByKey[expression.locationKey] ?? 'unknown'] >= rank[expression.minimum]
    }
    case 'map-region-knowledge': {
      const rank = { unknown: 0, heard: 1, visited: 2, familiar: 3 }
      return rank[context.map.regionKnowledgeByKey[expression.regionKey] ?? 'unknown'] >= rank[expression.minimum]
    }
    case 'map-fast-travel': return context.map.unlockedFastTravelPointKeys.includes(expression.fastTravelPointKey) === expression.unlocked
    case 'map-edge': return context.map.openEdgeKeys.includes(expression.edgeKey) === expression.open
    case 'time-number': {
      const value = expression.field === 'world-minute' ? context.time.worldMinute : Math.floor(context.time.worldMinute / context.time.minutesPerDay) + 1
      return compare(value, expression.comparator, expression.value)
    }
    case 'time-period': return context.time.timePeriodKey === expression.timePeriodKey
    case 'time-weather': return context.time.weatherKey === expression.weatherKey
    case 'time-deadline': {
      const deadline = context.time.deadlineWorldMinuteByKey[expression.deadlineKey]
      if (!Number.isFinite(deadline)) return false
      if (expression.relation === 'before') return context.time.worldMinute < deadline
      if (expression.relation === 'at-or-before') return context.time.worldMinute <= deadline
      if (expression.relation === 'after') return context.time.worldMinute > deadline
      return context.time.worldMinute >= deadline
    }
    case 'relation-faction-affinity': return compare(context.relations.factionAffinityByKey[expression.factionKey] ?? 0, expression.comparator, expression.value)
    case 'relation-attitude': return (context.relations.attitudeByActorKey[expression.actorKey] ?? 'neutral') === expression.attitude
    case 'relation-story-modifier': return compare(context.relations.storyModifierByActorKey[expression.actorKey] ?? 0, expression.comparator, expression.value)
    case 'actor-boolean': return context.actors[expression.actorKey] != null && context.actors[expression.actorKey][expression.field] === expression.value
    case 'actor-schedule': return context.actors[expression.actorKey]?.scheduleState === expression.state
    case 'world-flag': return Object.prototype.hasOwnProperty.call(context.world.flags, expression.flagKey) && Object.is(context.world.flags[expression.flagKey], expression.value)
    case 'world-region-pressure': return compare(context.world.regionPressureByKey[expression.regionKey] ?? 0, expression.comparator, expression.value)
    case 'world-faction-state': return context.world.factionStateByKey[expression.factionKey] === expression.state
    case 'world-ending-eligible': return Object.prototype.hasOwnProperty.call(context.world.endingEligibleByKey, expression.endingKey) && context.world.endingEligibleByKey[expression.endingKey] === expression.eligible
    case 'knowledge-visibility': {
      const rank = { hidden: 0, rumor: 1, known: 2 }
      return rank[context.knowledge.visibilityByKey[expression.knowledgeKey] ?? 'hidden'] >= rank[expression.minimum]
    }
    case 'knowledge-rumor-read': return context.knowledge.readRumorKeys.includes(expression.rumorKey) === expression.read
    case 'knowledge-achievement': return context.knowledge.earnedAchievementKeys.includes(expression.achievementKey) === expression.earned
  }
}

export interface TextOpenWorldConditionCatalogV1 {
  list(): TextOpenWorldConditionDefinitionV1[]
  get(conditionKey: string): TextOpenWorldConditionDefinitionV1 | null
  evaluate(conditionKey: string, context: TextOpenWorldConditionEvaluationContextV1): TextOpenWorldConditionEvaluationV1
  evaluateMany(conditionKeys: string[], context: TextOpenWorldConditionEvaluationContextV1): Record<string, TextOpenWorldConditionEvaluationV1>
}

export function createTextOpenWorldConditionCatalogV1(value: TextOpenWorldRuntimePackageV1 | string | unknown): TextOpenWorldConditionCatalogV1 {
  const modules = parseTextOpenWorldModulesV1(value)
  const refs = references(modules)
  const definitions = modules.actions.conditions.map((item, index) => ({
    key: item.key,
    expression: parseExpression(item.expression, refs, 1, { nodes: 0 }, `conditions[${index}].expression`),
    failureMessage: text(item.failureMessage, `conditions[${index}].failureMessage`),
  }))
  const byKey = new Map(definitions.map(item => [item.key, item]))
  const clone = (definition: TextOpenWorldConditionDefinitionV1) => structuredClone(definition)
  const evaluateOne = (conditionKey: string, context: TextOpenWorldConditionEvaluationContextV1): TextOpenWorldConditionEvaluationV1 => {
    const parsedKey = key(conditionKey, 'conditionKey')
    const definition = byKey.get(parsedKey)
    if (!definition) fail(((sfDetailP021)=>new SfProjectCopyText("/source_76496719e4a51d1912df1782",`Condition不存在:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(parsedKey)))
    const satisfied = evaluate(definition.expression, context)
    return { conditionKey: parsedKey, satisfied, publicReason: satisfied ? null : definition.failureMessage }
  }
  return {
    list: () => definitions.map(clone),
    get: conditionKey => { const definition = byKey.get(key(conditionKey, 'conditionKey')); return definition ? clone(definition) : null },
    evaluate: evaluateOne,
    evaluateMany: (conditionKeys, context) => Object.fromEntries(conditionKeys.map(conditionKey => {
      const result = evaluateOne(conditionKey, context)
      return [result.conditionKey, result]
    })),
  }
}
