import { appendIssue } from '../../i18n/validation-issues'
import { ProjectCopyText as IssueText } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/**
 * Text-open-world private state-evolution kernel.
 *
 * The OpenWorldEvolution names below describe a capability/data protocol;
 * they are not a product identity, release kind, session kind or UI entry.
 */
import type {
  OpenWorldEvolutionActionDefinition,
  OpenWorldEvolutionActorActionDefinition,
  OpenWorldEvolutionAtomicEffect,
  OpenWorldEvolutionCondition,
  OpenWorldEvolutionContentV1,
  OpenWorldEvolutionEffect,
  OpenWorldEvolutionEndingDefinition,
  OpenWorldEvolutionIssueDefinition,
  OpenWorldEvolutionModifierDefinition,
  OpenWorldEvolutionPresentationCandidateV1,
  OpenWorldEvolutionReport,
  OpenWorldEvolutionScheduledEffect,
  OpenWorldEvolutionValidationReport,
  ProductRuntimeEvent,
  ProductRuntimeEventType,
  OpenWorldEvolutionState,
} from '../types'

type Row = Record<string, unknown>
type ProductRuntimeEventDescriptor = {
  type: Extract<ProductRuntimeEventType, `open-world-evolution.${string}`>
  actorKey: string | null
  targetKey: string | null
  payload: Record<string, unknown>
  commandEnvelope?: boolean
}

const STABLE_KEY = /^[a-zA-Z0-9._:-]+$/
const MAX_SAFE_VALUE = 1_000_000_000

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_bc7ae1965e6c2c1203e3c921", `[text-open-world/evolution] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function row(value: unknown, label: string | SfProjectCopyFragment): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Row
}
function exact(value: Row, keys: readonly string[], label: string | SfProjectCopyFragment) {
  const actual = Object.keys(value)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) fail(((sfDetailP02)=>new SfProjectCopyText("/source_b1d3538b6bdccea11609d1ff",`${sfDetailP02} 字段不在白名单`,{p0:sfDetailP02}))(sfCopyParameter(label)))
}
function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = typeof value === 'string' ? value.trim() : ''
  if (!result || result.length > 160 || !STABLE_KEY.test(result)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP03} 不是稳定 key`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return result
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 10_000, allowEmpty = false): string {
  const result = typeof value === 'string' ? value.trim() : ''
  if ((!allowEmpty && !result) || result.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return result
}
function finite(value: unknown, label: string | SfProjectCopyFragment, minimum = -MAX_SAFE_VALUE, maximum = MAX_SAFE_VALUE): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) fail(((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP06)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP06} 无效`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return Number(value)
}
function array(value: unknown, label: string | SfProjectCopyFragment, maximum = 500): unknown[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP07)=>new SfProjectCopyText("/source_1c51805032aace513e95c07c",`${sfDetailP07} 必须是有限数组`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return value
}
function keys(value: unknown, label: string | SfProjectCopyFragment, maximum = 100): string[] {
  const result = array(value, label, maximum).map((item, index) => key(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(result).size !== result.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_d02bd29b797e58f877f62b2f",`${sfDetailP08} 不能重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return result
}
function stringValues(value: unknown, label: string | SfProjectCopyFragment, maximum = 100): string[] {
  const result = array(value, label, maximum).map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 160))
  if (new Set(result).size !== result.length) fail(((sfDetailP09)=>new SfProjectCopyText("/source_d02bd29b797e58f877f62b2f",`${sfDetailP09} 不能重复`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return result
}

function parseCondition(value: unknown, label: string | SfProjectCopyFragment): OpenWorldEvolutionCondition {
  const source = row(value, label)
  const sourceKind = source.source
  if (sourceKind === 'turn') {
    exact(source, ['source', 'operator', 'value'], label)
    if (!['eq', 'gte', 'lte'].includes(String(source.operator))) fail(((sfDetailP010)=>new SfProjectCopyText("/source_897e4a8c247184c70aae6fac",`${sfDetailP010}.operator 无效`,{p0:sfDetailP010}))(sfCopyParameter(label)))
    return { source: 'turn', operator: source.operator as 'eq', value: integer(source.value, sfCopyPath(["",".value"],[sfCopyParameter(label)]), 1, 100_000) }
  }
  exact(source, ['source', 'key', 'operator', 'value'], label)
  const targetKey = key(source.key, sfCopyPath(["",".key"],[sfCopyParameter(label)]))
  if (!['eq', 'gte', 'lte'].includes(String(source.operator))) fail(((sfDetailP011)=>new SfProjectCopyText("/source_897e4a8c247184c70aae6fac",`${sfDetailP011}.operator 无效`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  const operator = source.operator as 'eq' | 'gte' | 'lte'
  if (sourceKind === 'resource' || sourceKind === 'metric') {
    return { source: sourceKind, key: targetKey, operator, value: finite(source.value, sfCopyPath(["",".value"],[sfCopyParameter(label)])) }
  }
  if (!['issue-stage', 'decision-count', 'modifier-active', 'actor-stance'].includes(String(sourceKind))) {
    fail(((sfDetailP012)=>new SfProjectCopyText("/source_81785506ac7b965f43494dd9",`${sfDetailP012}.source 无效`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  }
  if (!['string', 'number', 'boolean'].includes(typeof source.value)) fail(((sfDetailP013)=>new SfProjectCopyText("/source_8383feb90220aaf426435087",`${sfDetailP013}.value 无效`,{p0:sfDetailP013}))(sfCopyParameter(label)))
  return { source: sourceKind as 'issue-stage', key: targetKey, operator, value: source.value as string | number | boolean }
}

function parseAtomicEffect(value: unknown, label: string | SfProjectCopyFragment): OpenWorldEvolutionAtomicEffect {
  const source = row(value, label)
  if (source.op === 'change-value') {
    exact(source, ['op', 'target', 'key', 'delta'], label)
    if (source.target !== 'resource' && source.target !== 'metric') fail(((sfDetailP014)=>new SfProjectCopyText("/source_ef94568c5e5ec868eaa71950",`${sfDetailP014}.target 无效`,{p0:sfDetailP014}))(sfCopyParameter(label)))
    return { op: 'change-value', target: source.target, key: key(source.key, sfCopyPath(["",".key"],[sfCopyParameter(label)])), delta: finite(source.delta, sfCopyPath(["",".delta"],[sfCopyParameter(label)])) }
  }
  if (source.op === 'change-issue-pressure') {
    exact(source, ['op', 'issueKey', 'delta'], label)
    return { op: 'change-issue-pressure', issueKey: key(source.issueKey, sfCopyPath(["",".issueKey"],[sfCopyParameter(label)])), delta: finite(source.delta, sfCopyPath(["",".delta"],[sfCopyParameter(label)])) }
  }
  if (source.op === 'create-report') {
    exact(source, ['op', 'reportKey', 'observerKey', 'visibility', 'text', 'confidence', 'expiresAfterTurns'], label)
    if (!['player', 'actor', 'debug'].includes(String(source.visibility))) fail(((sfDetailP015)=>new SfProjectCopyText("/source_8cb296edf65fcc6c5e970ce6",`${sfDetailP015}.visibility 无效`,{p0:sfDetailP015}))(sfCopyParameter(label)))
    return {
      op: 'create-report', reportKey: key(source.reportKey, sfCopyPath(["",".reportKey"],[sfCopyParameter(label)])),
      observerKey: key(source.observerKey, sfCopyPath(["",".observerKey"],[sfCopyParameter(label)])),
      visibility: source.visibility as 'player', text: text(source.text, sfCopyPath(["",".text"],[sfCopyParameter(label)]), 10_000),
      confidence: finite(source.confidence, sfCopyPath(["",".confidence"],[sfCopyParameter(label)]), 0, 1),
      expiresAfterTurns: source.expiresAfterTurns == null ? null : integer(source.expiresAfterTurns, sfCopyPath(["",".expiresAfterTurns"],[sfCopyParameter(label)]), 1, 10_000),
    }
  }
  fail(((sfDetailP016)=>new SfProjectCopyText("/source_ddd4e148c9c16fd41d092304",`${sfDetailP016}.op 无效`,{p0:sfDetailP016}))(sfCopyParameter(label)))
}

function parseEffect(value: unknown, label: string | SfProjectCopyFragment): OpenWorldEvolutionEffect {
  const source = row(value, label)
  if (source.op === 'apply-modifier') {
    exact(source, ['op', 'modifierKey'], label)
    return { op: 'apply-modifier', modifierKey: key(source.modifierKey, sfCopyPath(["",".modifierKey"],[sfCopyParameter(label)])) }
  }
  return parseAtomicEffect(source, label)
}

function parseConditions(value: unknown, label: string | SfProjectCopyFragment) {
  return array(value, label, 64).map((item, index) => parseCondition(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
}
function parseAtomicEffects(value: unknown, label: string | SfProjectCopyFragment) {
  return array(value, label, 128).map((item, index) => parseAtomicEffect(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
}
function parseEffects(value: unknown, label: string | SfProjectCopyFragment) {
  return array(value, label, 128).map((item, index) => parseEffect(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
}

function parseAction(value: unknown, label: string | SfProjectCopyFragment): OpenWorldEvolutionActionDefinition {
  const source = row(value, label)
  exact(source, ['key', 'title', 'description', 'category', 'requirements', 'costs', 'immediateEffects', 'delayedEffects', 'cooldownTurns', 'conflictsWith', 'tags'], label)
  if (source.category !== 'decision' && source.category !== 'policy') fail(((sfDetailP017)=>new SfProjectCopyText("/source_05e5116afe26401e17b47e31",`${sfDetailP017}.category 无效`,{p0:sfDetailP017}))(sfCopyParameter(label)))
  const costs = array(source.costs, sfCopyPath(["",".costs"],[sfCopyParameter(label)]), 32).map((item, index) => {
    const effect = parseAtomicEffect(item, sfCopyPath(["",".costs[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
    if (effect.op !== 'change-value' || effect.target !== 'resource' || effect.delta >= 0) fail(((sfDetailP018)=>new SfProjectCopyText("/source_46548890efe8ac71cd00856f",`${sfDetailP018}.costs 只能消耗资源`,{p0:sfDetailP018}))(sfCopyParameter(label)))
    return effect
  })
  return {
    key: key(source.key, sfCopyPath(["",".key"],[sfCopyParameter(label)])), title: text(source.title, sfCopyPath(["",".title"],[sfCopyParameter(label)]), 300),
    description: text(source.description, sfCopyPath(["",".description"],[sfCopyParameter(label)]), 5_000, true), category: source.category,
    requirements: parseConditions(source.requirements, sfCopyPath(["",".requirements"],[sfCopyParameter(label)])), costs,
    immediateEffects: parseEffects(source.immediateEffects, sfCopyPath(["",".immediateEffects"],[sfCopyParameter(label)])),
    delayedEffects: array(source.delayedEffects, sfCopyPath(["",".delayedEffects"],[sfCopyParameter(label)]), 32).map((item, index) => {
      const delayed = row(item, sfCopyPath(["",".delayedEffects[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      exact(delayed, ['afterTurns', 'effects'], sfCopyPath(["",".delayedEffects[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
      return { afterTurns: integer(delayed.afterTurns, sfCopyPath(["",".delayedEffects[","].afterTurns"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, 10_000), effects: parseAtomicEffects(delayed.effects, sfCopyPath(["",".delayedEffects[","].effects"],[sfCopyParameter(label),sfCopyParameter(index)])) }
    }),
    cooldownTurns: integer(source.cooldownTurns, sfCopyPath(["",".cooldownTurns"],[sfCopyParameter(label)]), 0, 10_000),
    conflictsWith: keys(source.conflictsWith, sfCopyPath(["",".conflictsWith"],[sfCopyParameter(label)])), tags: stringValues(source.tags, sfCopyPath(["",".tags"],[sfCopyParameter(label)])),
  }
}

function parseActorAction(value: unknown, label: string | SfProjectCopyFragment): OpenWorldEvolutionActorActionDefinition {
  const source = row(value, label)
  exact(source, ['key', 'title', 'requirements', 'effects', 'weight'], label)
  return {
    key: key(source.key, sfCopyPath(["",".key"],[sfCopyParameter(label)])), title: text(source.title, sfCopyPath(["",".title"],[sfCopyParameter(label)]), 300),
    requirements: parseConditions(source.requirements, sfCopyPath(["",".requirements"],[sfCopyParameter(label)])),
    effects: parseAtomicEffects(source.effects, sfCopyPath(["",".effects"],[sfCopyParameter(label)])), weight: integer(source.weight, sfCopyPath(["",".weight"],[sfCopyParameter(label)]), 1, 10_000),
  }
}

function parseContent(value: unknown): OpenWorldEvolutionContentV1 {
  const source = row(value, new SfProjectCopyText("/source_6529db443f1370494c43074f",'模拟内容'))
  exact(source, ['version', 'turnLimit', 'actionBudget', 'resources', 'metrics', 'actors', 'actions', 'modifiers', 'issues', 'endings', 'themes'], new SfProjectCopyText("/source_6529db443f1370494c43074f",'模拟内容'))
  if (source.version !== 1) fail(new SfProjectCopyText("/source_3cf103dcfc5006ce4922b746",'不支持的内容版本'))
  const resources = array(source.resources, 'resources', 100).map((item, index) => {
    const value = row(item, `resources[${index}]`)
    exact(value, ['key', 'title', 'description', 'initial', 'minimum', 'maximum', 'conserved'], `resources[${index}]`)
    const minimum = finite(value.minimum, `resources[${index}].minimum`)
    const maximum = finite(value.maximum, `resources[${index}].maximum`, minimum)
    return { key: key(value.key, `resources[${index}].key`), title: text(value.title, `resources[${index}].title`, 300), description: text(value.description, `resources[${index}].description`, 5_000, true), initial: finite(value.initial, `resources[${index}].initial`, minimum, maximum), minimum, maximum, conserved: Boolean(value.conserved) }
  })
  const metrics = array(source.metrics, 'metrics', 100).map((item, index) => {
    const value = row(item, `metrics[${index}]`)
    exact(value, ['key', 'title', 'description', 'initial', 'minimum', 'maximum', 'conserved', 'levels'], `metrics[${index}]`)
    const minimum = finite(value.minimum, `metrics[${index}].minimum`)
    const maximum = finite(value.maximum, `metrics[${index}].maximum`, minimum)
    const levels = array(value.levels, `metrics[${index}].levels`, 32).map((levelValue, levelIndex) => {
      const level = row(levelValue, `metrics[${index}].levels[${levelIndex}]`)
      exact(level, ['key', 'label', 'minimum'], `metrics[${index}].levels[${levelIndex}]`)
      return { key: key(level.key, `metrics[${index}].levels[${levelIndex}].key`), label: text(level.label, `metrics[${index}].levels[${levelIndex}].label`, 200), minimum: finite(level.minimum, `metrics[${index}].levels[${levelIndex}].minimum`, minimum, maximum) }
    }).sort((left, right) => left.minimum - right.minimum)
    return { key: key(value.key, `metrics[${index}].key`), title: text(value.title, `metrics[${index}].title`, 300), description: text(value.description, `metrics[${index}].description`, 5_000, true), initial: finite(value.initial, `metrics[${index}].initial`, minimum, maximum), minimum, maximum, conserved: Boolean(value.conserved), levels }
  })
  const actors = array(source.actors, 'actors', 100).map((item, index) => {
    const value = row(item, `actors[${index}]`)
    exact(value, ['key', 'title', 'description', 'kind', 'stance', 'capabilities', 'observationKeys', 'strategyActions'], `actors[${index}]`)
    if (value.kind !== 'actor' && value.kind !== 'organization') fail(((sfDetailP019)=>new SfProjectCopyText("/source_fb1353b742d4b6bcf5f63bc8",`actors[${sfDetailP019}].kind 无效`,{p0:sfDetailP019}))(sfCopyParameter(index)))
    const strategyActions = array(value.strategyActions, `actors[${index}].strategyActions`, 32)
      .map((action, actionIndex) => parseActorAction(action, `actors[${index}].strategyActions[${actionIndex}]`))
    return { key: key(value.key, `actors[${index}].key`), title: text(value.title, `actors[${index}].title`, 300), description: text(value.description, `actors[${index}].description`, 5_000, true), kind: value.kind as 'actor' | 'organization', stance: finite(value.stance, `actors[${index}].stance`, -100, 100), capabilities: stringValues(value.capabilities, `actors[${index}].capabilities`), observationKeys: keys(value.observationKeys, `actors[${index}].observationKeys`), strategyActions }
  })
  const actions = array(source.actions, 'actions', 200).map((item, index) => parseAction(item, `actions[${index}]`))
  const modifiers = array(source.modifiers, 'modifiers', 100).map((item, index): OpenWorldEvolutionModifierDefinition => {
    const value = row(item, `modifiers[${index}]`)
    exact(value, ['key', 'title', 'description', 'durationTurns', 'stackMode', 'recurringEffects'], `modifiers[${index}]`)
    if (!['replace', 'refresh', 'stack'].includes(String(value.stackMode))) fail(((sfDetailP020)=>new SfProjectCopyText("/source_a66d993aed31dea0a1c6ca13",`modifiers[${sfDetailP020}].stackMode 无效`,{p0:sfDetailP020}))(sfCopyParameter(index)))
    return { key: key(value.key, `modifiers[${index}].key`), title: text(value.title, `modifiers[${index}].title`, 300), description: text(value.description, `modifiers[${index}].description`, 5_000, true), durationTurns: integer(value.durationTurns, `modifiers[${index}].durationTurns`, 1, 10_000), stackMode: value.stackMode as 'replace', recurringEffects: parseAtomicEffects(value.recurringEffects, `modifiers[${index}].recurringEffects`) }
  })
  const issues = array(source.issues, 'issues', 100).map((item, index): OpenWorldEvolutionIssueDefinition => {
    const value = row(item, `issues[${index}]`)
    exact(value, ['key', 'title', 'description', 'initialPressure', 'minimumPressure', 'maximumPressure', 'driftPerTurn', 'stages', 'affectedActorKeys', 'crisis'], `issues[${index}]`)
    const minimumPressure = finite(value.minimumPressure, `issues[${index}].minimumPressure`)
    const maximumPressure = finite(value.maximumPressure, `issues[${index}].maximumPressure`, minimumPressure)
    const stages = array(value.stages, `issues[${index}].stages`, 32).map((stageValue, stageIndex) => {
      const stage = row(stageValue, `issues[${index}].stages[${stageIndex}]`)
      exact(stage, ['key', 'title', 'minimumPressure', 'description'], `issues[${index}].stages[${stageIndex}]`)
      return { key: key(stage.key, `issues[${index}].stages[${stageIndex}].key`), title: text(stage.title, `issues[${index}].stages[${stageIndex}].title`, 300), minimumPressure: finite(stage.minimumPressure, `issues[${index}].stages[${stageIndex}].minimumPressure`, minimumPressure, maximumPressure), description: text(stage.description, `issues[${index}].stages[${stageIndex}].description`, 5_000, true) }
    }).sort((left, right) => left.minimumPressure - right.minimumPressure)
    return { key: key(value.key, `issues[${index}].key`), title: text(value.title, `issues[${index}].title`, 300), description: text(value.description, `issues[${index}].description`, 5_000, true), initialPressure: finite(value.initialPressure, `issues[${index}].initialPressure`, minimumPressure, maximumPressure), minimumPressure, maximumPressure, driftPerTurn: finite(value.driftPerTurn, `issues[${index}].driftPerTurn`), stages, affectedActorKeys: keys(value.affectedActorKeys, `issues[${index}].affectedActorKeys`), crisis: Boolean(value.crisis) }
  })
  const endings = array(source.endings, 'endings', 32).map((item, index): OpenWorldEvolutionEndingDefinition => {
    const value = row(item, `endings[${index}]`)
    exact(value, ['key', 'title', 'description', 'narrativeNodeKey', 'priority', 'conditions'], `endings[${index}]`)
    return { key: key(value.key, `endings[${index}].key`), title: text(value.title, `endings[${index}].title`, 300), description: text(value.description, `endings[${index}].description`, 5_000, true), narrativeNodeKey: key(value.narrativeNodeKey, `endings[${index}].narrativeNodeKey`), priority: integer(value.priority, `endings[${index}].priority`, 0, 10_000), conditions: parseConditions(value.conditions, `endings[${index}].conditions`) }
  })
  const themes = array(source.themes, 'themes', 16).map((item, index) => {
    const value = row(item, `themes[${index}]`)
    exact(value, ['key', 'title', 'roleLabel', 'resourceLabel', 'issueLabel'], `themes[${index}]`)
    return { key: key(value.key, `themes[${index}].key`), title: text(value.title, `themes[${index}].title`, 300), roleLabel: text(value.roleLabel, `themes[${index}].roleLabel`, 100), resourceLabel: text(value.resourceLabel, `themes[${index}].resourceLabel`, 100), issueLabel: text(value.issueLabel, `themes[${index}].issueLabel`, 100) }
  })
  return { version: 1, turnLimit: integer(source.turnLimit, 'turnLimit', 1, 10_000), actionBudget: integer(source.actionBudget, 'actionBudget', 1, 20), resources, metrics, actors, actions, modifiers, issues, endings, themes }
}

export function parseOpenWorldEvolutionContent(value: string | unknown): OpenWorldEvolutionContentV1 {
  let parsed = value
  if (typeof value === 'string') {
    try { parsed = JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_5504e8d691fd82e9c4a3858f",'内容不是合法 JSON')) }
  }
  return structuredClone(parseContent(parsed))
}

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>(); const duplicate = new Set<string>()
  for (const value of values) { if (seen.has(value)) duplicate.add(value); else seen.add(value) }
  return [...duplicate].sort()
}

function effectReferences(effect: OpenWorldEvolutionEffect | OpenWorldEvolutionAtomicEffect) {
  if (effect.op === 'change-value') return [`${effect.target}:${effect.key}`]
  if (effect.op === 'change-issue-pressure') return [`issue:${effect.issueKey}`]
  if (effect.op === 'apply-modifier') return [`modifier:${effect.modifierKey}`]
  return []
}

export function validateOpenWorldEvolutionContent(input: {
  content: OpenWorldEvolutionContentV1 | string
  narrativeNodeKeys?: readonly string[]
}): OpenWorldEvolutionValidationReport {
  const content = parseOpenWorldEvolutionContent(input.content)
  const errors: string[] = []; const warnings: string[] = []; const missing = new Set<string>()
  const duplicateKeys = [
    ...duplicates(content.resources.map(item => item.key)).map(key => `resource:${key}`),
    ...duplicates(content.metrics.map(item => item.key)).map(key => `metric:${key}`),
    ...duplicates(content.actors.map(item => item.key)).map(key => `actor:${key}`),
    ...duplicates(content.actions.map(item => item.key)).map(key => `action:${key}`),
    ...duplicates(content.modifiers.map(item => item.key)).map(key => `modifier:${key}`),
    ...duplicates(content.issues.map(item => item.key)).map(key => `issue:${key}`),
    ...duplicates(content.endings.map(item => item.key)).map(key => `ending:${key}`),
    ...duplicates(content.themes.map(item => item.key)).map(key => `theme:${key}`),
    ...content.actors.flatMap(actor => duplicates(actor.strategyActions.map(action => action.key)).map(key => `actor-action:${actor.key}:${key}`)),
  ]
  if (duplicateKeys.length) appendIssue(errors, ((p0) => new IssueText("/source_5fcf543698b9374f4f691268", `稳定 key 重复:${p0}`, { p0: p0 }))(String(duplicateKeys.join(','))))
  const values = new Set([...content.resources.map(item => `resource:${item.key}`), ...content.metrics.map(item => `metric:${item.key}`)])
  const conservedValues = new Set([
    ...content.resources.filter(item => item.conserved).map(item => `resource:${item.key}`),
    ...content.metrics.filter(item => item.conserved).map(item => `metric:${item.key}`),
  ])
  const conservedMutationKeys = new Set<string>()
  const actorKeys = new Set(content.actors.map(item => item.key)); const actionKeys = new Set(content.actions.map(item => item.key))
  const modifierKeys = new Set(content.modifiers.map(item => item.key)); const issueKeys = new Set(content.issues.map(item => item.key))
  const issueStages = new Map(content.issues.map(issue => [issue.key, new Set(issue.stages.map(stage => stage.key))]))
  const checkCondition = (condition: OpenWorldEvolutionCondition) => {
    if ((condition.source === 'resource' || condition.source === 'metric') && !values.has(`${condition.source}:${condition.key}`)) missing.add(`${condition.source}:${condition.key}`)
    if (condition.source === 'issue-stage' && !issueStages.get(condition.key)?.has(String(condition.value))) missing.add(`issue-stage:${condition.key}:${String(condition.value)}`)
    if (condition.source === 'decision-count' && !actionKeys.has(condition.key)) missing.add(`action:${condition.key}`)
    if (condition.source === 'modifier-active' && !modifierKeys.has(condition.key)) missing.add(`modifier:${condition.key}`)
    if (condition.source === 'actor-stance' && !actorKeys.has(condition.key)) missing.add(`actor:${condition.key}`)
  }
  const checkEffect = (effect: OpenWorldEvolutionEffect | OpenWorldEvolutionAtomicEffect) => {
    for (const ref of effectReferences(effect)) {
      if (ref.startsWith('resource:') || ref.startsWith('metric:')) { if (!values.has(ref)) missing.add(ref) }
      else if (ref.startsWith('issue:')) { if (!issueKeys.has(ref.slice(6))) missing.add(ref) }
      else if (ref.startsWith('modifier:')) { if (!modifierKeys.has(ref.slice(9))) missing.add(ref) }
    }
    if (effect.op === 'change-value' && effect.delta !== 0 && conservedValues.has(`${effect.target}:${effect.key}`)) {
      conservedMutationKeys.add(`${effect.target}:${effect.key}`)
    }
    if (effect.op === 'create-report' && effect.observerKey !== 'player' && !actorKeys.has(effect.observerKey)) missing.add(`observer:${effect.observerKey}`)
  }
  for (const action of content.actions) {
    action.requirements.forEach(checkCondition); action.costs.forEach(checkEffect); action.immediateEffects.forEach(checkEffect)
    action.delayedEffects.flatMap(item => item.effects).forEach(checkEffect)
    action.conflictsWith.forEach(other => { if (!actionKeys.has(other)) missing.add(`action:${other}`) })
  }
  for (const modifier of content.modifiers) modifier.recurringEffects.forEach(checkEffect)
  for (const actor of content.actors) {
    actor.observationKeys.forEach(ref => { if (!values.has(ref) && !issueKeys.has(ref)) missing.add(`observation:${actor.key}:${ref}`) })
    for (const action of actor.strategyActions) { action.requirements.forEach(checkCondition); action.effects.forEach(checkEffect) }
  }
  for (const issue of content.issues) {
    if (!issue.stages.length || issue.stages[0]?.minimumPressure !== issue.minimumPressure) appendIssue(errors, ((p0) => new IssueText("/source_798b721389cebb3f43c39fda", `问题阶段未覆盖最小压力:${p0}`, { p0: p0 }))(String(issue.key)))
    issue.affectedActorKeys.forEach(actor => { if (!actorKeys.has(actor)) missing.add(`actor:${actor}`) })
  }
  const nodeKeys = input.narrativeNodeKeys ? new Set(input.narrativeNodeKeys) : null
  for (const ending of content.endings) {
    ending.conditions.forEach(checkCondition)
    if (nodeKeys && !nodeKeys.has(ending.narrativeNodeKey)) missing.add(`narrative-node:${ending.narrativeNodeKey}`)
  }
  if (!content.resources.length || !content.metrics.length || !content.actions.length || !content.actors.length || !content.issues.length || !content.endings.length) appendIssue(errors, new IssueText("/source_2f961dc72a2f59bae43bdc14", '模拟至少需要资源、指标、主体、行动、问题和结局'))
  if (!content.themes.length) appendIssue(errors, new IssueText("/source_d523cf051e519dc07929b0d7", '至少需要一套题材映射'))
  const unboundedGrowthKeys = new Set<string>()
  for (const action of content.actions.filter(item => item.cooldownTurns === 0 && item.costs.length === 0)) {
    for (const effect of action.immediateEffects) if (effect.op === 'change-value' && effect.delta > 0) unboundedGrowthKeys.add(`${effect.target}:${effect.key}`)
  }
  const signature = (action: OpenWorldEvolutionActionDefinition) => JSON.stringify({ requirements: action.requirements, immediateEffects: action.immediateEffects, delayedEffects: action.delayedEffects, cooldownTurns: action.cooldownTurns })
  const dominatedActionKeys = content.actions.filter((action, index, actions) => actions.some((other, otherIndex) => otherIndex !== index && signature(action) === signature(other)
    && action.costs.reduce((sum, cost) => sum - cost.delta, 0) > other.costs.reduce((sum, cost) => sum - cost.delta, 0))).map(item => item.key)
  const unsolvedCrisisKeys = content.issues.filter(issue => issue.crisis && ![
    ...content.actions.flatMap(action => [...action.immediateEffects, ...action.delayedEffects.flatMap(item => item.effects)]),
    ...content.modifiers.flatMap(modifier => modifier.recurringEffects),
    ...content.actors.flatMap(actor => actor.strategyActions.flatMap(action => action.effects)),
  ].some(effect => effect.op === 'change-issue-pressure' && effect.issueKey === issue.key && effect.delta < 0)).map(issue => issue.key)
  const bounds = new Map([
    ...content.resources.map(value => [`resource:${value.key}`, value] as const),
    ...content.metrics.map(value => [`metric:${value.key}`, value] as const),
  ])
  const unreachableEndingKeys = content.endings.filter(ending => ending.conditions.some(condition => {
    if (condition.source === 'turn') return condition.operator === 'gte' && condition.value > content.turnLimit
    if (condition.source === 'resource' || condition.source === 'metric') {
      const definition = bounds.get(`${condition.source}:${condition.key}`)
      if (!definition) return true
      return condition.operator === 'gte' ? condition.value > definition.maximum : condition.operator === 'lte' ? condition.value < definition.minimum : condition.value < definition.minimum || condition.value > definition.maximum
    }
    return false
  })).map(item => item.key)
  if (missing.size) appendIssue(errors, ((p0) => new IssueText("/source_6116f1af5f31bde4810714e8", `引用缺失:${p0}`, { p0: p0 }))(String([...missing].sort().join(','))))
  if (conservedMutationKeys.size) appendIssue(errors, ((p0) => new IssueText("/source_f1bdaa56ebaebe1e1cf9f076", `守恒值不得被规则修改:${p0}`, { p0: p0 }))(String([...conservedMutationKeys].sort().join(','))))
  if (unsolvedCrisisKeys.length) appendIssue(errors, ((p0) => new IssueText("/source_c820c054e8eabc3c4d72e1ad", `危机没有缓解路径:${p0}`, { p0: p0 }))(String(unsolvedCrisisKeys.join(','))))
  if (unreachableEndingKeys.length) appendIssue(errors, ((p0) => new IssueText("/source_9be1428f4aa180e97ad50632", `结局条件不可达:${p0}`, { p0: p0 }))(String(unreachableEndingKeys.join(','))))
  if (dominatedActionKeys.length) appendIssue(warnings, ((p0) => new IssueText("/source_8297c55bbaab8a5515e95edd", `行动被严格支配:${p0}`, { p0: p0 }))(String(dominatedActionKeys.join(','))))
  if (unboundedGrowthKeys.size) appendIssue(warnings, ((p0) => new IssueText("/source_35ce9e116c2b7f46509f9e18", `零成本无限增长风险:${p0}`, { p0: p0 }))(String([...unboundedGrowthKeys].join(','))))
  return { valid: errors.length === 0, errors, warnings, duplicateKeys, missingReferences: [...missing].sort(), dominatedActionKeys, unboundedGrowthKeys: [...unboundedGrowthKeys].sort(), conservedMutationKeys: [...conservedMutationKeys].sort(), unsolvedCrisisKeys, unreachableEndingKeys }
}

function issueStage(issue: OpenWorldEvolutionIssueDefinition, pressure: number) {
  return [...issue.stages].sort((left, right) => right.minimumPressure - left.minimumPressure)
    .find(stage => pressure >= stage.minimumPressure) ?? issue.stages[0]
}

const CURRENT_INTERNAL_SIMULATION_SCHEMA = 'storyforge.text-open-world.evolution' as const

export function createInitialOpenWorldEvolutionState(contentInput: OpenWorldEvolutionContentV1 | string, contentHash: string): OpenWorldEvolutionState {
  const content = parseOpenWorldEvolutionContent(contentInput)
  if (!/^[a-f0-9]{64}$/.test(contentHash)) fail(new SfProjectCopyText("/source_ed6e415a1424440875483cf3",'contentHash 无效'))
  return {
    schema: CURRENT_INTERNAL_SIMULATION_SCHEMA, version: 1, contentHash, turn: 1, turnLimit: content.turnLimit,
    phase: 'planning', actionBudget: content.actionBudget,
    resources: Object.fromEntries(content.resources.map(item => [item.key, item.initial])),
    metrics: Object.fromEntries(content.metrics.map(item => [item.key, item.initial])),
    actorStances: Object.fromEntries(content.actors.map(item => [item.key, item.stance])), activeModifiers: [],
    issues: content.issues.map(issue => ({ issueKey: issue.key, pressure: issue.initialPressure, stageKey: issueStage(issue, issue.initialPressure)?.key ?? '', resolved: false, lastChangedSequence: 0 })),
    reports: [], schedules: [], cooldowns: {}, decisionHistory: [], actorActionHistory: [], qualifiedEndingKey: null,
    lastTurnEventSequences: [],
  }
}

export function parseOpenWorldEvolutionState(value: unknown): OpenWorldEvolutionState | null {
  if (value == null) return null
  const source = row(value, new SfProjectCopyText("/source_c2df5d0ead1aabb89346b4a2",'演化状态'))
  const schema = String(source.schema)
  if (schema !== CURRENT_INTERNAL_SIMULATION_SCHEMA
    || source.version !== 1 || typeof source.contentHash !== 'string'
    || !/^[a-f0-9]{64}$/.test(source.contentHash)) fail(new SfProjectCopyText("/source_d802599800d847b29c41b578",'演化状态版本或内容哈希无效'))
  const state = {
    ...source,
    schema: CURRENT_INTERNAL_SIMULATION_SCHEMA,
  } as unknown as OpenWorldEvolutionState
  integer(state.turn, 'state.turn', 1, 10_000); integer(state.turnLimit, 'state.turnLimit', 1, 10_000); integer(state.actionBudget, 'state.actionBudget', 1, 20)
  if (!['planning', 'resolving', 'ended'].includes(state.phase)) fail(new SfProjectCopyText("/source_86a63781a751eae0c6308c28",'模拟阶段无效'))
  for (const [name, values] of [['resources', state.resources], ['metrics', state.metrics], ['actorStances', state.actorStances]] as const) {
    if (!values || typeof values !== 'object' || Array.isArray(values)) fail(((sfDetailP021)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP021} 无效`,{p0:sfDetailP021}))(sfCopyParameter(name)))
    for (const [entryKey, entry] of Object.entries(values)) { key(entryKey, sfCopyPath(["",".key"],[sfCopyParameter(name)])); finite(entry, `${name}.${entryKey}`) }
  }
  if (!Array.isArray(state.activeModifiers) || !Array.isArray(state.issues) || !Array.isArray(state.reports)
    || !Array.isArray(state.schedules) || !Array.isArray(state.decisionHistory) || !Array.isArray(state.actorActionHistory)
    || !Array.isArray(state.lastTurnEventSequences) || !state.cooldowns || typeof state.cooldowns !== 'object') fail(new SfProjectCopyText("/source_0bb5a9aea52ca5fe325f7f26",'演化状态集合无效'))
  return structuredClone(state)
}

function eventPayload(event: ProductRuntimeEvent): Row {
  try { return row(JSON.parse(event.payloadJson), sfCopyPath(["",".payload"],[sfCopyParameter(event.type)])) } catch (error) { if (error instanceof SyntaxError) fail(((sfDetailP022)=>new SfProjectCopyText("/source_f6b34e167c09897298fc9a66",`${sfDetailP022}.payload 不是 JSON`,{p0:sfDetailP022}))(sfCopyParameter(event.type))); throw error }
}

function requireState(current: OpenWorldEvolutionState | null): OpenWorldEvolutionState {
  const state = parseOpenWorldEvolutionState(current)
  if (!state) fail(new SfProjectCopyText("/source_170e20d1811d397cef3ac3bf",'事件缺少文字开放世界内部状态演化状态'))
  return state
}

export function applyOpenWorldEvolutionProductRuntimeEvent(current: OpenWorldEvolutionState | null, event: ProductRuntimeEvent): OpenWorldEvolutionState {
  const state = requireState(current); const payload = eventPayload(event)
  const turn = () => integer(payload.turn, sfCopyPath(["",".turn"],[sfCopyParameter(event.type)]), 1, state.turnLimit)
  const remember = () => { if (!state.lastTurnEventSequences.includes(event.sequence)) state.lastTurnEventSequences.push(event.sequence) }
  switch (event.type) {
    case 'open-world-evolution.turn.started': {
      if (state.phase !== 'planning' || turn() !== state.turn || state.qualifiedEndingKey) fail(new SfProjectCopyText("/source_2ffd3e08a4fb011a26bd8b7d",'回合不能开始'))
      const decisionKeys = keys(payload.decisionKeys, 'decisionKeys', state.actionBudget)
      if (decisionKeys.length > state.actionBudget) fail(new SfProjectCopyText("/source_b7e44178cd3c018ae37fc73f",'行动预算超限'))
      state.phase = 'resolving'; state.lastTurnEventSequences = [event.sequence]; break
    }
    case 'open-world-evolution.decision.committed': {
      if (state.phase !== 'resolving' || turn() !== state.turn) fail(new SfProjectCopyText("/source_208db57451518f082f3c56ba",'决策不在结算阶段'))
      const actionKey = key(payload.actionKey, 'actionKey'); const availableTurn = integer(payload.availableTurn, 'availableTurn', state.turn, state.turnLimit + 10_000)
      if (state.decisionHistory.some(item => item.eventSequence === event.sequence)) fail(new SfProjectCopyText("/source_f22e0adecf6e8e5d3589931b",'决策事件重复'))
      state.decisionHistory.push({ eventSequence: event.sequence, turn: state.turn, actionKey, actorKey: 'player' }); state.cooldowns[actionKey] = availableTurn; remember(); break
    }
    case 'open-world-evolution.decision.rejected': remember(); break
    case 'open-world-evolution.resource.changed':
    case 'open-world-evolution.metric.changed': {
      if (state.phase !== 'resolving') fail(new SfProjectCopyText("/source_f1c9ffd08b3fa094cd9d4015",'数值只能在结算阶段变化'))
      const target = event.type === 'open-world-evolution.resource.changed' ? state.resources : state.metrics
      const targetKey = key(payload.key, 'value.key'); const before = finite(payload.before, 'value.before'); const delta = finite(payload.delta, 'value.delta'); const after = finite(payload.after, 'value.after')
      if (target[targetKey] !== before || before + delta !== after) fail(new SfProjectCopyText("/source_04d32b1156da55c3043f7189",'数值变化证据与状态不一致'))
      target[targetKey] = after; remember(); break
    }
    case 'open-world-evolution.modifier.applied': {
      const modifier = row(payload.modifier, 'modifier') as unknown as OpenWorldEvolutionState['activeModifiers'][number]
      key(modifier.instanceKey, 'modifier.instanceKey'); key(modifier.modifierKey, 'modifier.modifierKey'); integer(modifier.remainingTurns, 'modifier.remainingTurns', 1, 10_000); integer(modifier.stacks, 'modifier.stacks', 1, 1_000)
      const index = state.activeModifiers.findIndex(item => item.instanceKey === modifier.instanceKey)
      if (index >= 0) state.activeModifiers[index] = structuredClone(modifier); else state.activeModifiers.push(structuredClone(modifier)); remember(); break
    }
    case 'open-world-evolution.modifier.ticked': {
      const instanceKey = key(payload.instanceKey, 'modifier.instanceKey'); const remainingTurns = integer(payload.remainingTurns, 'modifier.remainingTurns', 1, 10_000)
      const modifier = state.activeModifiers.find(item => item.instanceKey === instanceKey); if (!modifier || remainingTurns !== modifier.remainingTurns - 1) fail(new SfProjectCopyText("/source_18c75a7b7ceb0a3f9835d949",'modifier tick 无效'))
      modifier.remainingTurns = remainingTurns; remember(); break
    }
    case 'open-world-evolution.modifier.expired':
    case 'open-world-evolution.modifier.removed': {
      const instanceKey = key(payload.instanceKey, 'modifier.instanceKey'); const before = state.activeModifiers.length
      state.activeModifiers = state.activeModifiers.filter(item => item.instanceKey !== instanceKey); if (state.activeModifiers.length === before) fail(new SfProjectCopyText("/source_1cca05d8b318a09612a9f738",'modifier 不存在')); remember(); break
    }
    case 'open-world-evolution.effect.scheduled': {
      const schedule = row(payload.schedule, 'schedule') as unknown as OpenWorldEvolutionScheduledEffect
      key(schedule.scheduleId, 'schedule.scheduleId'); integer(schedule.dueTurn, 'schedule.dueTurn', state.turn + 1, state.turnLimit + 10_000)
      if (state.schedules.some(item => item.scheduleId === schedule.scheduleId)) fail(new SfProjectCopyText("/source_543efc4f90b91163d3ce69e2",'延迟效果重复'))
      state.schedules.push(structuredClone(schedule)); remember(); break
    }
    case 'open-world-evolution.effect.settled': {
      const scheduleId = key(payload.scheduleId, 'scheduleId'); const schedule = state.schedules.find(item => item.scheduleId === scheduleId)
      if (!schedule || schedule.status !== 'pending' || schedule.dueTurn > state.turn) fail(new SfProjectCopyText("/source_a5923ed6cb863986159bfae3",'延迟效果尚未到期或已结算'))
      schedule.status = 'settled'; schedule.settledSequence = event.sequence; remember(); break
    }
    case 'open-world-evolution.actor.action-resolved': {
      const actorKey = key(payload.actorKey, 'actorKey'); const actionKey = key(payload.actionKey, 'actionKey')
      if (turn() !== state.turn) fail(new SfProjectCopyText("/source_94d0f122d34f9f7696963b3f",'主体行动回合不一致'))
      state.actorActionHistory.push({ eventSequence: event.sequence, turn: state.turn, actorKey, actionKey }); remember(); break
    }
    case 'open-world-evolution.issue.created': {
      const issueKey = key(payload.issueKey, 'issueKey'); if (state.issues.some(item => item.issueKey === issueKey)) fail(new SfProjectCopyText("/source_8aaa2a11df020c6856c402eb",'问题已存在'))
      state.issues.push({ issueKey, pressure: finite(payload.pressure, 'pressure'), stageKey: key(payload.stageKey, 'stageKey'), resolved: false, lastChangedSequence: event.sequence }); remember(); break
    }
    case 'open-world-evolution.issue.stage-changed': {
      const issueKey = key(payload.issueKey, 'issueKey'); const issue = state.issues.find(item => item.issueKey === issueKey); if (!issue) fail(new SfProjectCopyText("/source_400ab8e0cfa0e02bd1ef0530",'问题不存在'))
      const beforePressure = finite(payload.beforePressure, 'beforePressure'); const afterPressure = finite(payload.afterPressure, 'afterPressure')
      if (issue.pressure !== beforePressure) fail(new SfProjectCopyText("/source_53972181e3edbdeb5a1aa05d",'问题压力证据不一致'))
      issue.pressure = afterPressure; issue.stageKey = key(payload.toStageKey, 'toStageKey'); issue.lastChangedSequence = event.sequence; remember(); break
    }
    case 'open-world-evolution.issue.resolved': {
      const issueKey = key(payload.issueKey, 'issueKey'); const issue = state.issues.find(item => item.issueKey === issueKey); if (!issue || issue.resolved) fail(new SfProjectCopyText("/source_b838ab82142dd1b21722e4ae",'问题不存在或已解决'))
      issue.resolved = true; issue.lastChangedSequence = event.sequence; remember(); break
    }
    case 'open-world-evolution.report.created': {
      const report = row(payload.report, 'report') as unknown as OpenWorldEvolutionReport
      key(report.reportId, 'report.reportId'); if (state.reports.some(item => item.reportId === report.reportId)) fail(new SfProjectCopyText("/source_8350c332b4966554d0468c09",'报告重复'))
      if (!Array.isArray(report.sourceEventSequences) || report.sourceEventSequences.some(sequence => !Number.isInteger(sequence) || sequence < 1 || sequence >= event.sequence)) fail(new SfProjectCopyText("/source_8db1b26b04bc843209404ab7",'报告证据无效'))
      state.reports.push(structuredClone(report)); state.reports = state.reports.slice(-240); remember(); break
    }
    case 'open-world-evolution.ending.qualified': {
      if (state.qualifiedEndingKey) fail(new SfProjectCopyText("/source_bace4fd7ea76c8ec6529ed45",'结局已确定'))
      state.qualifiedEndingKey = key(payload.endingKey, 'endingKey'); remember(); break
    }
    case 'open-world-evolution.narrative.synced': remember(); break
    case 'open-world-evolution.turn.ended': {
      if (state.phase !== 'resolving' || turn() !== state.turn) fail(new SfProjectCopyText("/source_79a85d0de67caed4000826ac",'回合尚未开始'))
      const nextTurn = integer(payload.nextTurn, 'nextTurn', state.turn, state.turnLimit + 1)
      if (nextTurn !== state.turn + (state.qualifiedEndingKey ? 0 : 1)) fail(new SfProjectCopyText("/source_e02eece2d013b05cd7cdbb4e",'下一回合无效'))
      const sequences = array(payload.eventSequences, 'eventSequences', 10_000).map((value, index) => integer(value, `eventSequences[${index}]`, 1, event.sequence))
      if (!sequences.includes(event.sequence)) sequences.push(event.sequence)
      state.lastTurnEventSequences = [...new Set(sequences)].sort((left, right) => left - right)
      state.turn = nextTurn; state.phase = state.qualifiedEndingKey ? 'ended' : 'planning'; break
    }
    default: fail(((sfDetailP023)=>new SfProjectCopyText("/source_ac455219b5de62cd022d6c93",`未知文字开放世界内部状态演化事件:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(event.type)))
  }
  return state
}

function compare(actual: string | number | boolean, operator: 'eq' | 'gte' | 'lte', expected: string | number | boolean): boolean {
  if (operator === 'eq') return actual === expected
  if (typeof actual !== 'number' || typeof expected !== 'number') return false
  return operator === 'gte' ? actual >= expected : actual <= expected
}

export function evaluateOpenWorldEvolutionCondition(condition: OpenWorldEvolutionCondition, state: OpenWorldEvolutionState): boolean {
  if (condition.source === 'turn') return compare(state.turn, condition.operator, condition.value)
  if (condition.source === 'resource') return compare(state.resources[condition.key] ?? Number.NaN, condition.operator, condition.value)
  if (condition.source === 'metric') return compare(state.metrics[condition.key] ?? Number.NaN, condition.operator, condition.value)
  if (condition.source === 'issue-stage') return compare(state.issues.find(item => item.issueKey === condition.key)?.stageKey ?? '', condition.operator, condition.value)
  if (condition.source === 'decision-count') return compare(state.decisionHistory.filter(item => item.actionKey === condition.key).length, condition.operator, condition.value)
  if (condition.source === 'modifier-active') return compare(state.activeModifiers.some(item => item.modifierKey === condition.key), condition.operator, condition.value)
  return compare(state.actorStances[condition.key] ?? Number.NaN, condition.operator, condition.value)
}

export function availableOpenWorldEvolutionActions(
  contentInput: OpenWorldEvolutionContentV1 | string,
  stateInput: OpenWorldEvolutionState,
  locale?: LangCode,
) {
  const content = parseOpenWorldEvolutionContent(contentInput); const state = requireState(stateInput)
  return content.actions.map(action => {
    const failed = action.requirements.find(condition => !evaluateOpenWorldEvolutionCondition(condition, state))
    const cooling = (state.cooldowns[action.key] ?? 1) > state.turn
    const unaffordable = action.costs.find(cost => (state.resources[cost.key] ?? Number.NaN) + cost.delta < (content.resources.find(item => item.key === cost.key)?.minimum ?? 0))
    // Only the request reader supplies a locale. Replay and visibility hashes use the original diagnostics.
    const reason = state.phase !== 'planning'
      ? formatProjectCopyText(locale, '/source_396f6cfb22c47dc3227fa917', '当前不在决策阶段')
      : state.qualifiedEndingKey ? formatProjectCopyText(locale, '/source_cf4bdb0473646ac200a81ebc', '本局已进入结局')
      : failed ? formatProjectCopyText(locale, '/source_5141efda7b2c8850d13e035d', '前置条件未满足')
      : cooling ? formatProjectCopyText(locale, '/source_2e4d871c6e7448bd68a619dd',
          `冷却至第 ${state.cooldowns[action.key]} 回合`, { p0: state.cooldowns[action.key] })
      : unaffordable ? formatProjectCopyText(locale, '/source_cb4ab0e9d68a9091aec2c49c', '资源不足')
      : ''
    return { action, available: state.phase === 'planning' && !state.qualifiedEndingKey && !failed && !cooling && !unaffordable, reason }
  })
}

function hash32(value: string): number {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) { result ^= value.charCodeAt(index); result = Math.imul(result, 16777619) }
  return result >>> 0
}

function chooseActorAction(actions: OpenWorldEvolutionActorActionDefinition[], seed: string, turn: number, actorKey: string) {
  const available = actions.filter(action => action.weight > 0)
  const total = available.reduce((sum, action) => sum + action.weight, 0); if (!total) return null
  let cursor = hash32(`${seed}\u0000${turn}\u0000${actorKey}`) % total
  for (const action of available) { if (cursor < action.weight) return action; cursor -= action.weight }
  return available[available.length - 1] ?? null
}

function valueDefinition(content: OpenWorldEvolutionContentV1, target: 'resource' | 'metric', targetKey: string) {
  return (target === 'resource' ? content.resources : content.metrics).find(item => item.key === targetKey)
}

export interface PlanOpenWorldEvolutionTurnInput {
  content: OpenWorldEvolutionContentV1 | string
  state: OpenWorldEvolutionState
  decisionKeys: string[]
  seed: string
  startingSequence: number
}

export function planOpenWorldEvolutionTurn(input: PlanOpenWorldEvolutionTurnInput): {
  descriptors: ProductRuntimeEventDescriptor[]
  projected: OpenWorldEvolutionState
  ending: OpenWorldEvolutionEndingDefinition | null
} {
  const content = parseOpenWorldEvolutionContent(input.content); let projected = requireState(input.state)
  if (projected.phase !== 'planning' || projected.qualifiedEndingKey) fail(new SfProjectCopyText("/source_1920538c2f4b0ddf5af67e81",'当前不能结算回合'))
  if (!Array.isArray(input.decisionKeys) || input.decisionKeys.length > projected.actionBudget || new Set(input.decisionKeys).size !== input.decisionKeys.length) fail(new SfProjectCopyText("/source_d740625e3e2ac86d1de9cdcf",'决策队列无效或超过预算'))
  const availability = new Map(availableOpenWorldEvolutionActions(content, projected).map(item => [item.action.key, item]))
  for (const actionKey of input.decisionKeys) if (!availability.get(actionKey)?.available) fail(((sfDetailP024,sfDetailP1)=>new SfProjectCopyText("/source_7bc979b146033dbce2a924e2",`行动不可用:${sfDetailP024}:${sfDetailP1}`,{p0:sfDetailP024,p1:sfDetailP1}))(sfCopyParameter(actionKey),sfCopyParameter(availability.get(actionKey)?.reason ?? new SfProjectCopyText('/source_0db3db44213b39629289a62e', '未登记'))))
  for (const actionKey of input.decisionKeys) {
    const action = availability.get(actionKey)!.action
    if (action.conflictsWith.some(other => input.decisionKeys.includes(other))) fail(((sfDetailP025)=>new SfProjectCopyText("/source_2e32ca08a3e33d08cb05ebef",`行动互斥:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(actionKey)))
  }
  const descriptors: ProductRuntimeEventDescriptor[] = []
  const emit = (type: ProductRuntimeEventDescriptor['type'], payload: Record<string, unknown>, actorKey: string | null = null, targetKey: string | null = null, commandEnvelope = false) => {
    const descriptor = { type, payload, actorKey, targetKey, commandEnvelope }; descriptors.push(descriptor)
    const sequence = input.startingSequence + descriptors.length
    projected = applyOpenWorldEvolutionProductRuntimeEvent(projected, { projectId: 0, sessionId: 0, sequence, type, actorKey, targetKey, payloadJson: JSON.stringify(payload), createdAt: 0 })
    return sequence
  }
  const turn = projected.turn
  emit('open-world-evolution.turn.started', { turn, decisionKeys: input.decisionKeys }, 'player', null, true)
  const applyAtomic = (effect: OpenWorldEvolutionAtomicEffect, sourceKey: string) => {
    if (effect.op === 'change-value') {
      const target = effect.target === 'resource' ? projected.resources : projected.metrics
      const definition = valueDefinition(content, effect.target, effect.key); const before = target[effect.key]
      if (!definition || before == null) fail(((sfDetailP026,sfDetailP12)=>new SfProjectCopyText("/source_bce327b79af4b702f272c45c",`数值不存在:${sfDetailP026}:${sfDetailP12}`,{p0:sfDetailP026,p1:sfDetailP12}))(sfCopyParameter(effect.target),sfCopyParameter(effect.key)))
      const after = before + effect.delta
      if (!Number.isFinite(after) || after < definition.minimum || after > definition.maximum) fail(((sfDetailP027,sfDetailP13)=>new SfProjectCopyText("/source_189472b7f908fe5449355873",`数值越界:${sfDetailP027}:${sfDetailP13}`,{p0:sfDetailP027,p1:sfDetailP13}))(sfCopyParameter(effect.target),sfCopyParameter(effect.key)))
      emit(effect.target === 'resource' ? 'open-world-evolution.resource.changed' : 'open-world-evolution.metric.changed', { turn, key: effect.key, before, delta: effect.delta, after, sourceKey }, null, effect.key)
    } else if (effect.op === 'change-issue-pressure') {
      const definition = content.issues.find(item => item.key === effect.issueKey); const issue = projected.issues.find(item => item.issueKey === effect.issueKey)
      if (!definition || !issue) fail(((sfDetailP028)=>new SfProjectCopyText("/source_d1ce9162c215ed3eac6e63d2",`问题不存在:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(effect.issueKey)))
      const after = Math.max(definition.minimumPressure, Math.min(definition.maximumPressure, issue.pressure + effect.delta)); const nextStage = issueStage(definition, after)
      if (after !== issue.pressure || nextStage?.key !== issue.stageKey) emit('open-world-evolution.issue.stage-changed', { turn, issueKey: issue.issueKey, beforePressure: issue.pressure, afterPressure: after, fromStageKey: issue.stageKey, toStageKey: nextStage?.key ?? issue.stageKey, sourceKey }, null, issue.issueKey)
      if (after === definition.minimumPressure && !projected.issues.find(item => item.issueKey === issue.issueKey)?.resolved) emit('open-world-evolution.issue.resolved', { turn, issueKey: issue.issueKey, sourceKey }, null, issue.issueKey)
    } else {
      const sourceEventSequences = [...projected.lastTurnEventSequences]
      const report: OpenWorldEvolutionReport = { reportId: `${effect.reportKey}:${turn}:${input.startingSequence + descriptors.length + 1}`, reportKey: effect.reportKey, turn, observerKey: effect.observerKey, visibility: effect.visibility, text: effect.text, confidence: effect.confidence, sourceEventSequences, expiresAtTurn: effect.expiresAfterTurns == null ? null : turn + effect.expiresAfterTurns }
      emit('open-world-evolution.report.created', { turn, report }, effect.observerKey === 'player' ? 'system' : effect.observerKey, effect.reportKey)
    }
  }
  for (const schedule of projected.schedules.filter(item => item.status === 'pending' && item.dueTurn <= turn)) {
    for (const effect of schedule.effects) applyAtomic(effect, `schedule:${schedule.scheduleId}`)
    emit('open-world-evolution.effect.settled', { turn, scheduleId: schedule.scheduleId }, null, schedule.scheduleId)
  }
  for (const active of [...projected.activeModifiers]) {
    const modifier = content.modifiers.find(item => item.key === active.modifierKey); if (!modifier) fail(((sfDetailP029)=>new SfProjectCopyText("/source_84e3a439ec493c8d37899eb0",`冻结 modifier 缺失:${sfDetailP029}`,{p0:sfDetailP029}))(sfCopyParameter(active.modifierKey)))
    for (let stack = 0; stack < active.stacks; stack += 1) for (const effect of modifier.recurringEffects) applyAtomic(effect, `modifier:${active.instanceKey}`)
    if (active.remainingTurns <= 1) emit('open-world-evolution.modifier.expired', { turn, instanceKey: active.instanceKey }, null, active.instanceKey)
    else emit('open-world-evolution.modifier.ticked', { turn, instanceKey: active.instanceKey, remainingTurns: active.remainingTurns - 1 }, null, active.instanceKey)
  }
  const applyEffect = (effect: OpenWorldEvolutionEffect, sourceActionKey: string) => {
    if (effect.op !== 'apply-modifier') { applyAtomic(effect, `action:${sourceActionKey}`); return }
    const definition = content.modifiers.find(item => item.key === effect.modifierKey); if (!definition) fail(((sfDetailP030)=>new SfProjectCopyText("/source_902a2000bba26a43a91cbf9d",`modifier 不存在:${sfDetailP030}`,{p0:sfDetailP030}))(sfCopyParameter(effect.modifierKey)))
    const same = projected.activeModifiers.filter(item => item.modifierKey === definition.key)
    const instanceKey = definition.stackMode === 'stack' ? `${definition.key}:${turn}:${same.length + 1}` : definition.key
    const previous = same.find(item => item.instanceKey === instanceKey)
    emit('open-world-evolution.modifier.applied', { turn, modifier: { instanceKey, modifierKey: definition.key, sourceActionKey, appliedTurn: turn, remainingTurns: definition.durationTurns, stacks: definition.stackMode === 'stack' ? 1 : definition.stackMode === 'refresh' ? (previous?.stacks ?? 1) : 1 } }, null, instanceKey)
  }
  for (const actionKey of input.decisionKeys) {
    const action = content.actions.find(item => item.key === actionKey)!
    emit('open-world-evolution.decision.committed', { turn, actionKey, availableTurn: Math.min(content.turnLimit + 1, turn + action.cooldownTurns + 1) }, 'player', actionKey)
    for (const cost of action.costs) applyAtomic(cost, `cost:${actionKey}`)
    for (const effect of action.immediateEffects) applyEffect(effect, actionKey)
    action.delayedEffects.forEach((delayed, index) => {
      const schedule: OpenWorldEvolutionScheduledEffect = { scheduleId: `${actionKey}:${turn}:${index}`, sourceActionKey: actionKey, dueTurn: turn + delayed.afterTurns, effects: delayed.effects, status: 'pending', createdSequence: input.startingSequence + descriptors.length + 1, settledSequence: null }
      emit('open-world-evolution.effect.scheduled', { turn, schedule }, 'player', schedule.scheduleId)
    })
  }
  for (const actor of content.actors) {
    const available = actor.strategyActions.filter(action => action.requirements.every(condition => evaluateOpenWorldEvolutionCondition(condition, projected)))
    const action = chooseActorAction(available, input.seed, turn, actor.key); if (!action) continue
    const actionSequence = emit('open-world-evolution.actor.action-resolved', { turn, actorKey: actor.key, actionKey: action.key, strategyEvidence: `fnv1a:${input.seed}:${turn}:${actor.key}` }, actor.key, action.key)
    for (const effect of action.effects) applyAtomic(effect, `actor-action:${actionSequence}`)
  }
  for (const issue of content.issues) if (!projected.issues.find(item => item.issueKey === issue.key)?.resolved && issue.driftPerTurn !== 0) applyAtomic({ op: 'change-issue-pressure', issueKey: issue.key, delta: issue.driftPerTurn }, `issue-drift:${issue.key}`)
  const summaryEvidence = projected.lastTurnEventSequences.filter(sequence => sequence > input.startingSequence)
  emit('open-world-evolution.report.created', { turn, report: { reportId: `turn-summary:${turn}`, reportKey: 'turn-summary', turn, observerKey: 'player', visibility: 'player', text: `第 ${turn} 回合已结算：${input.decisionKeys.length ? input.decisionKeys.join('、') : '未安排主动决策'}。`, confidence: 1, sourceEventSequences: summaryEvidence, expiresAtTurn: null } satisfies OpenWorldEvolutionReport }, 'system', 'turn-summary')
  const ending = [...content.endings].sort((left, right) => right.priority - left.priority || left.key.localeCompare(right.key))
    .find(candidate => candidate.conditions.every(condition => evaluateOpenWorldEvolutionCondition(condition, projected))) ?? null
  if (ending) emit('open-world-evolution.ending.qualified', { turn, endingKey: ending.key, narrativeNodeKey: ending.narrativeNodeKey, evidenceSequences: [...projected.lastTurnEventSequences] }, null, ending.key)
  emit('open-world-evolution.narrative.synced', { turn, projection: openWorldEvolutionProjection(projected) })
  const nextSequence = input.startingSequence + descriptors.length + 1
  emit('open-world-evolution.turn.ended', { turn, nextTurn: ending ? turn : turn + 1, eventSequences: [...projected.lastTurnEventSequences, nextSequence] })
  return { descriptors, projected, ending }
}

export function openWorldEvolutionProjection(stateInput: OpenWorldEvolutionState) {
  const state = requireState(stateInput)
  return { turn: state.turn, resources: structuredClone(state.resources), metrics: structuredClone(state.metrics), issueStages: Object.fromEntries(state.issues.map(issue => [issue.issueKey, issue.stageKey])), endingKey: state.qualifiedEndingKey }
}

export function visibleOpenWorldEvolutionReports(stateInput: OpenWorldEvolutionState, observerKey = 'player') {
  const state = requireState(stateInput)
  return state.reports.filter(report => (report.visibility === 'player' || (report.visibility === 'actor' && report.observerKey === observerKey))
    && (report.expiresAtTurn == null || report.expiresAtTurn >= state.turn))
}

/** A branch starts a new local event stream at sequence zero. Preserve the
 * semantic snapshot while clearing parent-stream sequence references; parent
 * provenance remains on ProductRuntimeSession.parentThroughSequence. */
export function rebaseOpenWorldEvolutionStateForBranch(
  stateInput: OpenWorldEvolutionState,
): OpenWorldEvolutionState {
  const state = requireState(stateInput)
  return {
    ...state,
    activeModifiers: state.activeModifiers.map(item => ({ ...item })),
    issues: state.issues.map(item => ({ ...item, lastChangedSequence: 0 })),
    reports: state.reports.map(item => ({ ...item, sourceEventSequences: [] })),
    schedules: state.schedules.map(item => ({ ...item, createdSequence: 0, settledSequence: null })),
    decisionHistory: state.decisionHistory.map(item => ({ ...item, eventSequence: 0 })),
    actorActionHistory: state.actorActionHistory.map(item => ({ ...item, eventSequence: 0 })),
    lastTurnEventSequences: [],
  }
}

export function validateOpenWorldEvolutionPresentationCandidate(input: {
  candidate: OpenWorldEvolutionPresentationCandidateV1
  state: OpenWorldEvolutionState
  events: readonly ProductRuntimeEvent[]
}): OpenWorldEvolutionPresentationCandidateV1 {
  const state = requireState(input.state); const candidate = structuredClone(input.candidate)
  if (!['turn-briefing', 'advisor-performance', 'outcome-narration', 'actor-action-suggestion'].includes(candidate.kind)
    || !candidate.text.trim() || candidate.text.length > 20_000 || !Array.isArray(candidate.evidenceEventSequences)
    || new Set(candidate.evidenceEventSequences).size !== candidate.evidenceEventSequences.length) fail(new SfProjectCopyText("/source_ad8e52e0200671234c97c321",'AI 表现候选结构无效'))
  const evidence = new Map(input.events.map(event => [event.sequence, event]))
  if (!candidate.evidenceEventSequences.length || candidate.evidenceEventSequences.some(sequence => !evidence.get(sequence)?.type.startsWith('open-world-evolution.'))) fail(new SfProjectCopyText("/source_963590acc3d528f6251ffd43",'AI 表现候选引用了不存在或越界事件'))
  for (const fact of candidate.assertedFacts) {
    let actual: string | number | null
    if (fact.source === 'resource') actual = state.resources[fact.key] ?? null
    else if (fact.source === 'metric') actual = state.metrics[fact.key] ?? null
    else if (fact.source === 'issue-stage') actual = state.issues.find(issue => issue.issueKey === fact.key)?.stageKey ?? null
    else actual = state.qualifiedEndingKey
    if (actual !== fact.value) fail(((sfDetailP031,sfDetailP14)=>new SfProjectCopyText("/source_34b1a553df12191a6698d6f5",`AI 表现候选事实冲突:${sfDetailP031}:${sfDetailP14}`,{p0:sfDetailP031,p1:sfDetailP14}))(sfCopyParameter(fact.source),sfCopyParameter(fact.key)))
  }
  return candidate
}

export function runOpenWorldEvolutionBatch(input: {
  content: OpenWorldEvolutionContentV1 | string
  contentHash: string
  seed: string
  turns: number
  decide: (state: OpenWorldEvolutionState, availableActionKeys: string[]) => string[]
}) {
  const content = parseOpenWorldEvolutionContent(input.content); let state = createInitialOpenWorldEvolutionState(content, input.contentHash)
  let sequence = 0; const events: ProductRuntimeEvent[] = []
  for (let index = 0; index < input.turns && state.phase !== 'ended'; index += 1) {
    const available = availableOpenWorldEvolutionActions(content, state).filter(item => item.available).map(item => item.action.key)
    const plan = planOpenWorldEvolutionTurn({ content, state, decisionKeys: input.decide(structuredClone(state), available), seed: input.seed, startingSequence: sequence })
    for (const descriptor of plan.descriptors) {
      sequence += 1
      events.push({ projectId: 0, sessionId: 0, sequence, type: descriptor.type, actorKey: descriptor.actorKey, targetKey: descriptor.targetKey, payloadJson: JSON.stringify(descriptor.payload), createdAt: 0 })
    }
    state = plan.projected
  }
  return { state, events }
}
