import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertTextOpenWorldMainlineRecognitionRuntimeContractV1 } from './mainline-recognition-runtime-contract'
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  TextOpenWorldActionCategoryV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldPlayerCharacterDefinitionV1,
  TextOpenWorldQuestLifecyclePolicyV1,
  TextOpenWorldQuestTypeV1,
  TextOpenWorldRuntimeModuleKeyV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldRuntimePackageV1 } from './runtime-package'

type Row = Record<string, unknown>

const KEY = /^[a-z][a-z0-9._:-]{0,199}$/
const SHA256 = /^[a-f0-9]{64}$/
const ACTION_CATEGORIES: TextOpenWorldActionCategoryV1[] = [
  'move', 'travel', 'fast-travel', 'observe', 'investigate', 'talk', 'take', 'use', 'equip', 'unequip', 'drop',
  'buy', 'sell', 'craft', 'accept-quest', 'restart-quest', 'abandon-quest', 'objective-action', 'quest-action', 'weather-action', 'actor-schedule-action', 'actor-state-action', 'claim-reward', 'attack-actor', 'steal', 'deceive', 'crime', 'start-combat', 'continue-combat', 'combat-state-action', 'escape',
  'director-action',
  'combat-basic-attack', 'combat-skill', 'combat-item', 'combat-enemy-skill', 'combat-reward-action',
  'rest', 'respawn', 'read', 'track', 'untrack', 'save', 'load-branch',
]
const QUEST_TYPES: TextOpenWorldQuestTypeV1[] = ['mainline', 'significant', 'ordinary', 'template']
const QUEST_POLICIES: TextOpenWorldQuestLifecyclePolicyV1[] = ['protected-wait', 'abandon-restart', 'abandon-terminal']

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_0f57ad1fae354c3c4b410209", `[text-open-world-modules] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function row(value: unknown, label: string | SfProjectCopyFragment): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Row
}
function exact(value: Row, keys: readonly string[], label: string | SfProjectCopyFragment) {
  const expected = [...keys].sort(); const actual = Object.keys(value).sort()
  if (expected.length !== actual.length || expected.some((key, index) => key !== actual[index])) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_bed33038436238695fbf0a28",`${sfDetailP02} 字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000, allowEmpty = false): string {
  if (typeof value !== 'string' || value.length > maximum || (!allowEmpty && !value.trim())) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}
function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const parsed = text(value, label, 200)
  if (!KEY.test(parsed)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_8a2a8f31a896228619c6b163",`${sfDetailP04} 不是稳定key`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return parsed
}
function nullableKey(value: unknown, label: string | SfProjectCopyFragment): string | null { return value == null ? null : key(value, label) }
function bool(value: unknown, label: string | SfProjectCopyFragment): boolean { if (typeof value !== 'boolean') fail(((sfDetailP05)=>new SfProjectCopyText("/source_cffc650527e1a799fa855b14",`${sfDetailP05} 必须是boolean`,{p0:sfDetailP05}))(sfCopyParameter(label))); return value }
function usesRelationshipCondition(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(usesRelationshipCondition)
  if (!value || typeof value !== 'object') return false
  const parsed = value as Record<string, unknown>
  if (['relation-faction-affinity', 'relation-attitude', 'relation-story-modifier'].includes(String(parsed.op))) return true
  if (parsed.op === 'player-number' && parsed.field === 'morality') return true
  return Object.values(parsed).some(usesRelationshipCondition)
}
function numberValue(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) fail(((sfDetailP06,sfDetailP12,sfDetailP2)=>new SfProjectCopyText("/source_f036b58b21879716f9b28b24",`${sfDetailP06} 必须在${sfDetailP12}到${sfDetailP2}之间`,{p0:sfDetailP06,p1:sfDetailP12,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(minimum),sfCopyParameter(maximum)))
  return value
}
function int(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  const parsed = numberValue(value, label, minimum, maximum); if (!Number.isInteger(parsed)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_40a57d561df308167786b467",`${sfDetailP07} 必须是整数`,{p0:sfDetailP07}))(sfCopyParameter(label))); return parsed
}
function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP08} 无效`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return value as T
}
function array(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): unknown[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP09)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP09} 必须是有界数组`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return value
}
function strings(value: unknown, label: string | SfProjectCopyFragment, kind: 'key' | 'text' = 'key'): string[] {
  const result = array(value, label).map((item, index) => kind === 'key' ? key(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])) : text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 2_000))
  if (new Set(result).size !== result.length) fail(((sfDetailP010)=>new SfProjectCopyText("/source_d02bd29b797e58f877f62b2f",`${sfDetailP010} 不能重复`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  return result
}
function catalog(value: unknown, label: string | SfProjectCopyFragment, fields: readonly string[]): Row[] {
  return array(value, label).map((item, index) => { const parsed = row(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])); exact(parsed, fields, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])); return parsed })
}
function keysOf(rows: Row[], label: string | SfProjectCopyFragment): Set<string> {
  const values = rows.map((item, index) => key(item.key, sfCopyPath(["","[","].key"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(values).size !== values.length) fail(((sfDetailP011)=>new SfProjectCopyText("/source_88905331b0c200b6a53a4558",`${sfDetailP011}.key 不能重复`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return new Set(values)
}
function requireRef(value: string | null, set: ReadonlySet<string>, label: string | SfProjectCopyFragment) {
  if (value != null && !set.has(value)) fail(((sfDetailP012,sfDetailP13)=>new SfProjectCopyText("/source_0f51c536d9116f8f71c24088",`${sfDetailP012} 引用不存在:${sfDetailP13}`,{p0:sfDetailP012,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(value)))
}
function requireRefs(values: readonly string[], set: ReadonlySet<string>, label: string | SfProjectCopyFragment) { values.forEach(value => requireRef(value, set, label)) }
function requireSameKeys(declared: readonly string[], actual: readonly string[], label: string | SfProjectCopyFragment) {
  const left = [...declared].sort()
  const right = [...actual].sort()
  if (left.length !== right.length || left.some((value, index) => value !== right[index])) {
    fail(((sfDetailP013,sfDetailP14,sfDetailP22)=>new SfProjectCopyText("/source_810d36ed5b76452e8d2d33f1",`${sfDetailP013} 双向引用不一致:declared=${sfDetailP14};actual=${sfDetailP22}`,{p0:sfDetailP013,p1:sfDetailP14,p2:sfDetailP22}))(sfCopyParameter(label),sfCopyParameter(left.join(',')),sfCopyParameter(right.join(','))))
  }
}
function combatModifiers(value: unknown, label: string | SfProjectCopyFragment): Row[] {
  const modifiers = catalog(value, label, ['stat', 'operation', 'amount'])
  const stats = modifiers.map((modifier, index) => {
    const stat = enumValue(modifier.stat, ['attack', 'defense', 'skillPower', 'criticalChanceBasisPoints'], sfCopyPath(["","[","].stat"],[sfCopyParameter(label),sfCopyParameter(index)]))
    if (modifier.operation !== 'add-flat') fail(((sfDetailP014,sfDetailP15)=>new SfProjectCopyText("/source_75f1c076e9c9d3b86d76f943",`${sfDetailP014}[${sfDetailP15}].operation无效`,{p0:sfDetailP014,p1:sfDetailP15}))(sfCopyParameter(label),sfCopyParameter(index)))
    int(modifier.amount, sfCopyPath(["","[","].amount"],[sfCopyParameter(label),sfCopyParameter(index)]), -1_000_000_000, 1_000_000_000)
    return stat
  })
  if (new Set(stats).size !== stats.length) fail(((sfDetailP015)=>new SfProjectCopyText("/source_d17f05189a3d811e5df4c3d3",`${sfDetailP015}同一属性只能声明一个修正`,{p0:sfDetailP015}))(sfCopyParameter(label)))
  return modifiers
}
function versioned(packageValue: TextOpenWorldRuntimePackageV1, moduleKey: TextOpenWorldRuntimeModuleKeyV1, allowedVersions: number[] = [1]): Row {
  const payload = row(packageValue.modules[moduleKey].payload, sfCopyPath(["",".payload"],[sfCopyParameter(moduleKey)]))
  if (!allowedVersions.includes(Number(payload.version))) fail(((sfDetailP016)=>new SfProjectCopyText("/source_51895cb54d22bf0453a0d619",`${sfDetailP016}.payload.version 无效`,{p0:sfDetailP016}))(sfCopyParameter(moduleKey)))
  if (packageValue.modules[moduleKey].schemaVersion !== payload.version) fail(((sfDetailP017)=>new SfProjectCopyText("/source_657998dba35337af00118061",`${sfDetailP017}.schemaVersion与payload.version不一致`,{p0:sfDetailP017}))(sfCopyParameter(moduleKey)))
  return payload
}

function playerDefinition(value: unknown): Row {
  const player = row(value, 'actors.player')
  exact(player, ['key', 'identity', 'build'], 'actors.player')
  if (player.key !== 'player') fail(new SfProjectCopyText("/source_49a18356bda5bc15ae302a01",'actors.player.key必须为player'))
  const identity = row(player.identity, 'actors.player.identity')
  exact(identity, [
    'name', 'pronouns', 'appearance', 'background', 'personality', 'publicKnowledge', 'privateKnowledge',
    'shortGoal', 'longGoal', 'portrayal', 'sourceRefs',
  ], 'actors.player.identity')
  ;[
    'name', 'pronouns', 'appearance', 'background', 'personality', 'publicKnowledge', 'privateKnowledge',
    'shortGoal', 'longGoal', 'portrayal',
  ].forEach(field => text(identity[field], `actors.player.identity.${field}`, 20_000, field !== 'name'))
  strings(identity.sourceRefs, 'actors.player.identity.sourceRefs', 'text')
  const build = row(player.build, 'actors.player.build')
  exact(build, [
    'progressionProfileKey', 'initialLevel', 'attributes', 'learnedSkillKeys', 'startingItemKeys', 'startingCurrency',
  ], 'actors.player.build')
  if (key(build.progressionProfileKey, 'actors.player.build.progressionProfileKey') !== 'progression.default') {
    fail(new SfProjectCopyText("/source_8da1e2b294144aee4641e61e",'首版主角只能使用progression.default成长配置'))
  }
  int(build.initialLevel, 'actors.player.build.initialLevel', 1, 20)
  int(build.startingCurrency, 'actors.player.build.startingCurrency', 0, 1_000_000_000)
  strings(build.learnedSkillKeys, 'actors.player.build.learnedSkillKeys')
  strings(build.startingItemKeys, 'actors.player.build.startingItemKeys')
  const attributes = row(build.attributes, 'actors.player.build.attributes')
  exact(attributes, ['power', 'vitality', 'agility'], 'actors.player.build.attributes')
  ;['power', 'vitality', 'agility'].forEach(field => int(attributes[field], `actors.player.build.attributes.${field}`, 0, 10_000))
  return player
}

/** Strict standalone parser used by the protagonist confirmation/compiler boundary. */
export function parseTextOpenWorldPlayerCharacterDefinitionV1(value: unknown): TextOpenWorldPlayerCharacterDefinitionV1 {
  return structuredClone(playerDefinition(value)) as unknown as TextOpenWorldPlayerCharacterDefinitionV1
}

let lastValidatedModules: { source: string; modules: TextOpenWorldParsedModulesV1 | string } | null = null

function moduleReuseSource(value: unknown): string | null {
  try {
    // Preserve exact text without sorting/normalizing every module again.
    // Reject values that JSON.stringify could erase or coerce; only the full
    // parser below can establish validity on a cache miss.
    let root = true
    const source = JSON.stringify(value, function (key, entry: unknown) {
      const descriptor = root ? null : Object.getOwnPropertyDescriptor(this, key)
      const original = root ? value : descriptor?.value
      root = false
      // Accessors/toJSON are not stable JSON snapshots; use the full parser.
      if ((descriptor && !('value' in descriptor)) || !Object.is(original, entry)
        || Object.is(entry, -0)) throw new SfProjectCopyError("/source_d0e8757bc53e40a0fa0fb0f5", 'not a plain JSON snapshot')
      const type = typeof entry
      if (type === 'undefined' || type === 'function' || type === 'symbol'
        || type === 'bigint' || (type === 'number' && !Number.isFinite(entry))) {
        throw new SfProjectCopyError("/source_e14eb9754cbbf7b171a0d6e5", 'not a lossless JSON value')
      }
      if (entry !== null && type === 'object' && !Array.isArray(entry)) {
        const prototype = Object.getPrototypeOf(entry)
        if (prototype !== Object.prototype && prototype !== null) throw new SfProjectCopyError("/source_c63b18ec801ed3d937cc2626", 'not a plain JSON object')
      }
      return entry
    })
    return source.length <= 2_000_000 ? source : null
  } catch { return null }
}

/** Strictly validates every module/reference; identical JSON reuses a private, bounded result. */
export function parseTextOpenWorldModulesV1(value: TextOpenWorldRuntimePackageV1 | string | unknown): TextOpenWorldParsedModulesV1 {
  const source = moduleReuseSource(value)
  if (source != null && lastValidatedModules?.source === source) {
    // A private lossless JSON snapshot is cheaper to copy for large authored
    // catalogs; every caller still receives independent mutable objects.
    return typeof lastValidatedModules.modules === 'string'
      ? JSON.parse(lastValidatedModules.modules) as TextOpenWorldParsedModulesV1
      : structuredClone(lastValidatedModules.modules)
  }
  const modules = parseTextOpenWorldModulesUncachedV1(value)
  // Neither caller mutations nor a different package/hash can change this
  // private value. Retain only one package; source/DB authority checks stay live.
  lastValidatedModules = source == null ? null : {
    source, modules: moduleReuseSource(modules) ?? structuredClone(modules),
  }
  return modules
}

function parseTextOpenWorldModulesUncachedV1(value: TextOpenWorldRuntimePackageV1 | string | unknown): TextOpenWorldParsedModulesV1 {
  const packageValue = parseTextOpenWorldRuntimePackageV1(value)

  const narrative = versioned(packageValue, 'narrative', [1, 2])
  const authoredNarrativeModule = narrative.version === 2
  exact(narrative, authoredNarrativeModule
    ? ['version', 'storylines', 'stages', 'endings', 'scenes', 'fixedChoices', 'randomEventPresentations']
    : ['version', 'storylines', 'stages', 'endings', 'scenes', 'fixedChoices'], 'narrative')
  const storylines = catalog(narrative.storylines, 'narrative.storylines', ['key', 'kind', 'ownerKind', 'ownerKey', 'title', 'summary', 'stageKeys', 'endingKeys'])
  const narrativeStages = catalog(narrative.stages, 'narrative.stages', ['key', 'storylineKey', 'order', 'title', 'summary', 'questKeys', 'sceneKeys', 'safeWaitPoint'])
  const endings = catalog(narrative.endings, 'narrative.endings', ['key', 'title', 'summary', 'conditionKeys'])
  const scenes = catalog(narrative.scenes, 'narrative.scenes', authoredNarrativeModule
    ? [
        'key', 'order', 'sourceKind', 'sourceKey', 'title', 'purpose', 'regionKey', 'locationKey', 'questKey', 'stageKey',
        'objectiveKey', 'actorKey', 'interactionKey', 'randomEventKey', 'participantKeys', 'openingText', 'bodyText',
        'successText', 'failureText', 'attitudeOpenings', 'allowedKnowledgeClaimKeys', 'forbiddenFutureObjectiveKeys',
        'availabilityConditionKeys', 'actionKeys', 'fixedChoiceKeys',
      ]
    : ['key', 'title', 'purpose', 'locationKey', 'participantKeys', 'actionKeys', 'fixedChoiceKeys'])
  const fixedChoices = catalog(narrative.fixedChoices, 'narrative.fixedChoices', ['key', 'sceneKey', 'label', 'description', 'actionKey'])
  const randomEventPresentations = authoredNarrativeModule
    ? catalog(narrative.randomEventPresentations, 'narrative.randomEventPresentations', [
        'key', 'order', 'randomEventKey', 'openingText', 'resolutionText', 'rumorKey', 'rumorRequirementKey',
        'rumorText', 'reliability', 'sourceClaimKeys',
      ])
    : []
  const storylineKeys = keysOf(storylines, 'narrative.storylines'); const narrativeStageKeys = keysOf(narrativeStages, 'narrative.stages')
  const endingKeys = keysOf(endings, 'narrative.endings'); const sceneKeys = keysOf(scenes, 'narrative.scenes'); const choiceKeys = keysOf(fixedChoices, 'narrative.fixedChoices')
  for (const [index, item] of storylines.entries()) {
    enumValue(item.kind, ['mainline', 'significant'], `narrative.storylines[${index}].kind`)
    const ownerKind = enumValue(item.ownerKind, ['core', 'character', 'faction', 'region'], `narrative.storylines[${index}].ownerKind`)
    if (ownerKind === 'core' ? item.ownerKey != null : item.ownerKey == null) fail(((sfDetailP018)=>new SfProjectCopyText("/source_1af13ec40d46190c6ac08c7f",`narrative.storylines[${sfDetailP018}].ownerKey 与ownerKind不一致`,{p0:sfDetailP018}))(sfCopyParameter(index)))
    nullableKey(item.ownerKey, `narrative.storylines[${index}].ownerKey`); text(item.title, `narrative.storylines[${index}].title`, 2_000); text(item.summary, `narrative.storylines[${index}].summary`)
    requireRefs(strings(item.stageKeys, `narrative.storylines[${index}].stageKeys`), narrativeStageKeys, new SfProjectCopyText("/source_43a4fe4650aa7931b51e5275",'storyline stage'))
    requireRefs(strings(item.endingKeys, `narrative.storylines[${index}].endingKeys`), endingKeys, new SfProjectCopyText("/source_8d00b9a6fcc920f7bedae93a",'storyline ending'))
  }
  if (storylines.filter(item => item.kind === 'mainline').length !== 1) fail(new SfProjectCopyText("/source_68c399f834d795f80177b73a",'必须且只能有一条mainline'))
  storylines.forEach((item, index) => {
    const storylineKey = key(item.key, `narrative.storylines[${index}].key`)
    requireSameKeys(
      strings(item.stageKeys, `narrative.storylines[${index}].stageKeys`),
      narrativeStages.filter(stage => stage.storylineKey === storylineKey).map(stage => String(stage.key)),
      ((sfDetailP019)=>new SfProjectCopyText("/source_f462b12a59f90926e29ddc0e",`storyline ${sfDetailP019} stages`,{p0:sfDetailP019}))(sfCopyParameter(storylineKey)),
    )
  })
  const mainline = storylines.find(item => item.kind === 'mainline')!
  if (strings(mainline.endingKeys, 'narrative.mainline.endingKeys').length !== packageValue.experienceContract.endingCount) {
    fail(new SfProjectCopyText("/source_700c9905cbba0f2f0597ea63",'主线结局数量与experienceContract.endingCount不一致'))
  }
  narrativeStages.forEach((item, index) => {
    requireRef(key(item.storylineKey, `narrative.stages[${index}].storylineKey`), storylineKeys, new SfProjectCopyText("/source_c277d5df6420b95da0665445",'stage storyline'))
    int(item.order, `narrative.stages[${index}].order`, 0, 10_000); text(item.title, `narrative.stages[${index}].title`, 2_000); text(item.summary, `narrative.stages[${index}].summary`); bool(item.safeWaitPoint, `narrative.stages[${index}].safeWaitPoint`)
    strings(item.questKeys, `narrative.stages[${index}].questKeys`); requireRefs(strings(item.sceneKeys, `narrative.stages[${index}].sceneKeys`), sceneKeys, new SfProjectCopyText("/source_d3a48b896ae1936d396eab38",'stage scene'))
  })
  endings.forEach((item, index) => { text(item.title, `narrative.endings[${index}].title`, 2_000); text(item.summary, `narrative.endings[${index}].summary`); strings(item.conditionKeys, `narrative.endings[${index}].conditionKeys`) })
  scenes.forEach((item, index) => {
    const label = `narrative.scenes[${index}]`
    text(item.title, sfCopyPath(["",".title"],[sfCopyParameter(label)]), 2_000); text(item.purpose, sfCopyPath(["",".purpose"],[sfCopyParameter(label)])); key(item.locationKey, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)]))
    strings(item.participantKeys, sfCopyPath(["",".participantKeys"],[sfCopyParameter(label)])); strings(item.actionKeys, sfCopyPath(["",".actionKeys"],[sfCopyParameter(label)]))
    requireRefs(strings(item.fixedChoiceKeys, sfCopyPath(["",".fixedChoiceKeys"],[sfCopyParameter(label)])), choiceKeys, new SfProjectCopyText("/source_aaebc5b3739e6305a8bf7c4c",'scene choice'))
    if (!authoredNarrativeModule) return
    int(item.order, sfCopyPath(["",".order"],[sfCopyParameter(label)]), 1, 1_000_000)
    const sourceKind = enumValue(item.sourceKind, ['quest-offer', 'quest-objective', 'quest-resolution', 'actor-dialogue', 'location-interaction', 'random-event'], sfCopyPath(["",".sourceKind"],[sfCopyParameter(label)]))
    const sourceKey = key(item.sourceKey, sfCopyPath(["",".sourceKey"],[sfCopyParameter(label)]))
    key(item.regionKey, sfCopyPath(["",".regionKey"],[sfCopyParameter(label)]))
    const questKey = nullableKey(item.questKey, sfCopyPath(["",".questKey"],[sfCopyParameter(label)]))
    const stageKey = nullableKey(item.stageKey, sfCopyPath(["",".stageKey"],[sfCopyParameter(label)]))
    const objectiveKey = nullableKey(item.objectiveKey, sfCopyPath(["",".objectiveKey"],[sfCopyParameter(label)]))
    const actorKey = nullableKey(item.actorKey, sfCopyPath(["",".actorKey"],[sfCopyParameter(label)]))
    const interactionKey = nullableKey(item.interactionKey, sfCopyPath(["",".interactionKey"],[sfCopyParameter(label)]))
    const randomEventKey = nullableKey(item.randomEventKey, sfCopyPath(["",".randomEventKey"],[sfCopyParameter(label)]))
    const expectedSourceKey = sourceKind === 'quest-objective' ? objectiveKey
      : sourceKind === 'actor-dialogue' ? actorKey
        : sourceKind === 'location-interaction' ? interactionKey
          : sourceKind === 'random-event' ? randomEventKey : questKey
    if (!expectedSourceKey || sourceKey !== expectedSourceKey) fail(((sfDetailP020)=>new SfProjectCopyText("/source_1dc6256900aa9b10544b3528",`${sfDetailP020}.sourceKey与sourceKind不一致`,{p0:sfDetailP020}))(sfCopyParameter(label)))
    if (sourceKind === 'quest-objective') {
      if (!questKey || !stageKey || !objectiveKey || actorKey || interactionKey || randomEventKey) fail(((sfDetailP021)=>new SfProjectCopyText("/source_f3406767ea79a40c202609f6",`${sfDetailP021}任务目标场景引用不完整`,{p0:sfDetailP021}))(sfCopyParameter(label)))
    } else if (sourceKind === 'quest-offer') {
      if (!questKey || stageKey || objectiveKey || interactionKey || randomEventKey) fail(((sfDetailP022)=>new SfProjectCopyText("/source_0c1857a5a546295c5b245d99",`${sfDetailP022}任务委托场景引用不完整`,{p0:sfDetailP022}))(sfCopyParameter(label)))
    } else if (sourceKind === 'quest-resolution') {
      if (!questKey || !stageKey || objectiveKey || interactionKey || randomEventKey) fail(((sfDetailP023)=>new SfProjectCopyText("/source_e256b1e52e13876b1573cf6e",`${sfDetailP023}任务收束场景引用不完整`,{p0:sfDetailP023}))(sfCopyParameter(label)))
    } else if (sourceKind === 'actor-dialogue') {
      if (questKey || stageKey || objectiveKey || !actorKey || interactionKey || randomEventKey) fail(((sfDetailP024)=>new SfProjectCopyText("/source_8418de33fe15291e64ac0f21",`${sfDetailP024}角色对话场景引用不完整`,{p0:sfDetailP024}))(sfCopyParameter(label)))
    } else if (sourceKind === 'location-interaction') {
      if (questKey || stageKey || objectiveKey || actorKey || !interactionKey || randomEventKey) fail(((sfDetailP025)=>new SfProjectCopyText("/source_5869b489113bac8b5a2243e8",`${sfDetailP025}地点交互场景引用不完整`,{p0:sfDetailP025}))(sfCopyParameter(label)))
    } else if (questKey || stageKey || objectiveKey || actorKey || interactionKey || !randomEventKey) fail(((sfDetailP026)=>new SfProjectCopyText("/source_46c989ce46fb73a5e33da487",`${sfDetailP026}随机事件场景引用不完整`,{p0:sfDetailP026}))(sfCopyParameter(label)))
    text(item.openingText, sfCopyPath(["",".openingText"],[sfCopyParameter(label)])); text(item.bodyText, sfCopyPath(["",".bodyText"],[sfCopyParameter(label)])); text(item.successText, sfCopyPath(["",".successText"],[sfCopyParameter(label)]))
    if (item.failureText != null) text(item.failureText, sfCopyPath(["",".failureText"],[sfCopyParameter(label)]))
    if (item.attitudeOpenings == null) {
      if (sourceKind === 'actor-dialogue') fail(((sfDetailP027)=>new SfProjectCopyText("/source_7ba4aa97ff47b4d8bef57256",`${sfDetailP027}角色对话必须提供三档态度开场`,{p0:sfDetailP027}))(sfCopyParameter(label)))
    } else {
      if (sourceKind !== 'actor-dialogue') fail(((sfDetailP028)=>new SfProjectCopyText("/source_5b3858fac551a9fac0a427d6",`${sfDetailP028}只有角色对话可以提供三档态度开场`,{p0:sfDetailP028}))(sfCopyParameter(label)))
      const attitudes = row(item.attitudeOpenings, sfCopyPath(["",".attitudeOpenings"],[sfCopyParameter(label)]))
      exact(attitudes, ['bad', 'neutral', 'good'], sfCopyPath(["",".attitudeOpenings"],[sfCopyParameter(label)]))
      ;['bad', 'neutral', 'good'].forEach(band => text(attitudes[band], `${label}.attitudeOpenings.${band}`, 2_000))
    }
    strings(item.allowedKnowledgeClaimKeys, sfCopyPath(["",".allowedKnowledgeClaimKeys"],[sfCopyParameter(label)]))
    strings(item.forbiddenFutureObjectiveKeys, sfCopyPath(["",".forbiddenFutureObjectiveKeys"],[sfCopyParameter(label)]))
    strings(item.availabilityConditionKeys, sfCopyPath(["",".availabilityConditionKeys"],[sfCopyParameter(label)]))
  })
  fixedChoices.forEach((item, index) => { requireRef(key(item.sceneKey, `narrative.fixedChoices[${index}].sceneKey`), sceneKeys, new SfProjectCopyText("/source_acf1957187f81b6e3e69d047",'choice scene')); text(item.label, `narrative.fixedChoices[${index}].label`, 2_000); text(item.description, `narrative.fixedChoices[${index}].description`); key(item.actionKey, `narrative.fixedChoices[${index}].actionKey`) })
  if (authoredNarrativeModule) {
    const sceneOrders = scenes.map((item, index) => int(item.order, `narrative.scenes[${index}].order`, 1, 1_000_000))
    if (new Set(sceneOrders).size !== sceneOrders.length) fail(new SfProjectCopyText("/source_dbb9adf8b1665b6dceb4100b",'narrative.scenes.order不能重复'))
    keysOf(randomEventPresentations, 'narrative.randomEventPresentations')
    const eventOrders = randomEventPresentations.map((item, index) => {
      const label = `narrative.randomEventPresentations[${index}]`
      const order = int(item.order, sfCopyPath(["",".order"],[sfCopyParameter(label)]), 1, 1_000_000)
      key(item.randomEventKey, sfCopyPath(["",".randomEventKey"],[sfCopyParameter(label)]))
      text(item.openingText, sfCopyPath(["",".openingText"],[sfCopyParameter(label)])); text(item.resolutionText, sfCopyPath(["",".resolutionText"],[sfCopyParameter(label)]))
      const rumorKey = nullableKey(item.rumorKey, sfCopyPath(["",".rumorKey"],[sfCopyParameter(label)]))
      const requirementKey = nullableKey(item.rumorRequirementKey, sfCopyPath(["",".rumorRequirementKey"],[sfCopyParameter(label)]))
      const rumorText = item.rumorText == null ? null : text(item.rumorText, sfCopyPath(["",".rumorText"],[sfCopyParameter(label)]))
      if ((rumorKey != null) !== (requirementKey != null) || (rumorKey != null) !== (rumorText != null)
        || (rumorKey != null) !== (item.reliability === 'uncertain'
          || item.reliability === 'likely' || item.reliability === 'confirmed')) fail(((sfDetailP029)=>new SfProjectCopyText("/source_e8bb42b72ebed3e885c19343",`${sfDetailP029}传闻字段必须成组出现`,{p0:sfDetailP029}))(sfCopyParameter(label)))
      strings(item.sourceClaimKeys, sfCopyPath(["",".sourceClaimKeys"],[sfCopyParameter(label)]))
      return order
    })
    if (new Set(eventOrders).size !== eventOrders.length) fail(new SfProjectCopyText("/source_2ca0258a9fec3bdb3c1501f5",'narrative.randomEventPresentations.order不能重复'))
  }

  const world = versioned(packageValue, 'world', [1, 2, 3])
  const legacyWorldModule = world.version === 1
  const worldHasLocationKnowledge = world.version === 3
  exact(world, ['version', 'initialLocationKey', 'regions', 'locations', 'edges', 'fastTravelPoints'], 'world')
  const regions = catalog(world.regions, 'world.regions', legacyWorldModule
    ? ['key', 'title', 'description', 'locationKeys', 'initialKnowledge']
    : ['key', 'title', 'description', 'theme', 'levelBand', 'knowledgePolicy', 'locationKeys', 'fastTravelPointKey', 'initialKnowledge', 'sourceRefs', 'presentationRefs'])
  const locations = catalog(world.locations, 'world.locations', legacyWorldModule
    ? ['key', 'regionKey', 'title', 'description', 'kind', 'tags']
    : worldHasLocationKnowledge
      ? ['key', 'regionKey', 'title', 'description', 'kind', 'tags', 'purpose', 'functions', 'earlyArrivalDescription', 'initialKnowledge', 'sourceRefs', 'presentationRefs']
      : ['key', 'regionKey', 'title', 'description', 'kind', 'tags', 'purpose', 'functions', 'earlyArrivalDescription', 'sourceRefs', 'presentationRefs'])
  const edges = catalog(world.edges, 'world.edges', legacyWorldModule
    ? ['key', 'fromLocationKey', 'toLocationKey', 'bidirectional', 'travelMinutes', 'conditionKeys']
    : ['key', 'fromLocationKey', 'toLocationKey', 'bidirectional', 'travelMinutes', 'conditionKeys', 'description', 'riskProfile', 'sourceRefs'])
  const travelPoints = catalog(world.fastTravelPoints, 'world.fastTravelPoints', ['key', 'locationKey', 'unlockedByDefault', 'canRespawn'])
  const regionKeys = keysOf(regions, 'world.regions'); const locationKeys = keysOf(locations, 'world.locations'); keysOf(edges, 'world.edges'); const travelPointKeys = keysOf(travelPoints, 'world.fastTravelPoints')
  const initialLocationKey = key(world.initialLocationKey, 'world.initialLocationKey')
  requireRef(initialLocationKey, locationKeys, new SfProjectCopyText("/source_81ec7f56f055cd870a9decc5",'initial location'))
  regions.forEach((item, index) => {
    text(item.title, `world.regions[${index}].title`, 2_000); text(item.description, `world.regions[${index}].description`)
    const ownedLocations = strings(item.locationKeys, `world.regions[${index}].locationKeys`)
    requireRefs(ownedLocations, locationKeys, new SfProjectCopyText("/source_a28db966633a22469b69ae01",'region location'))
    enumValue(item.initialKnowledge, ['unknown', 'heard', 'visited', 'familiar'], `world.regions[${index}].initialKnowledge`)
    if (!legacyWorldModule) {
      text(item.theme, `world.regions[${index}].theme`)
      const levelBand = row(item.levelBand, `world.regions[${index}].levelBand`); exact(levelBand, ['minimum', 'maximum'], `world.regions[${index}].levelBand`)
      const minimum = int(levelBand.minimum, `world.regions[${index}].levelBand.minimum`, 1, 20)
      const maximum = int(levelBand.maximum, `world.regions[${index}].levelBand.maximum`, 1, 20)
      if (minimum > maximum) fail(((sfDetailP030)=>new SfProjectCopyText("/source_b9ecbcb2f046c2a243cdc50a",`world.regions[${sfDetailP030}].levelBand范围倒置`,{p0:sfDetailP030}))(sfCopyParameter(index)))
      enumValue(item.knowledgePolicy, ['hidden-until-heard', 'title-on-heard', 'always-visible'], `world.regions[${index}].knowledgePolicy`)
      requireRef(key(item.fastTravelPointKey, `world.regions[${index}].fastTravelPointKey`), travelPointKeys, new SfProjectCopyText("/source_a577227cf46bfc331dfb832b",'region fast travel point'))
      if (!strings(item.sourceRefs, `world.regions[${index}].sourceRefs`, 'text').length) fail(((sfDetailP031)=>new SfProjectCopyText("/source_247938d8133b33c1e70e9698",`world.regions[${sfDetailP031}] 必须说明来源`,{p0:sfDetailP031}))(sfCopyParameter(index)))
      strings(item.presentationRefs, `world.regions[${index}].presentationRefs`)
    }
  })
  locations.forEach((item, index) => {
    requireRef(key(item.regionKey, `world.locations[${index}].regionKey`), regionKeys, new SfProjectCopyText("/source_2771cf09ec8373fb7871cc88",'location region'))
    text(item.title, `world.locations[${index}].title`, 2_000); text(item.description, `world.locations[${index}].description`)
    enumValue(item.kind, ['settlement', 'interior', 'wilderness', 'dungeon', 'landmark'], `world.locations[${index}].kind`)
    strings(item.tags, `world.locations[${index}].tags`, 'text')
    if (!legacyWorldModule) {
      text(item.purpose, `world.locations[${index}].purpose`)
      if (!strings(item.functions, `world.locations[${index}].functions`, 'text').length) fail(((sfDetailP032)=>new SfProjectCopyText("/source_391d0d355ac18c93fbe3c9e5",`world.locations[${sfDetailP032}] 必须声明至少一种功能`,{p0:sfDetailP032}))(sfCopyParameter(index)))
      strings(item.functions, `world.locations[${index}].functions`, 'text').forEach((value, functionIndex) => enumValue(value, ['narrative', 'service', 'exploration', 'combat', 'crafting', 'travel'], `world.locations[${index}].functions[${functionIndex}]`))
      text(item.earlyArrivalDescription, `world.locations[${index}].earlyArrivalDescription`)
      if (worldHasLocationKnowledge) enumValue(item.initialKnowledge, ['unknown', 'heard', 'visited', 'familiar'], `world.locations[${index}].initialKnowledge`)
      if (!strings(item.sourceRefs, `world.locations[${index}].sourceRefs`, 'text').length) fail(((sfDetailP033)=>new SfProjectCopyText("/source_63613f5ce35f013618022104",`world.locations[${sfDetailP033}] 必须说明来源`,{p0:sfDetailP033}))(sfCopyParameter(index)))
      strings(item.presentationRefs, `world.locations[${index}].presentationRefs`)
    }
  })
  for (const region of regions) for (const locationKey of strings(region.locationKeys, 'region.locationKeys')) if (locations.find(item => item.key === locationKey)?.regionKey !== region.key) fail(((sfDetailP034,sfDetailP16)=>new SfProjectCopyText("/source_21279e6077c8cfd9fdfeaab0",`region/location反向引用不一致:${sfDetailP034}:${sfDetailP16}`,{p0:sfDetailP034,p1:sfDetailP16}))(sfCopyParameter(region.key),sfCopyParameter(locationKey)))
  regions.forEach((item, index) => requireSameKeys(
    strings(item.locationKeys, `world.regions[${index}].locationKeys`),
    locations.filter(location => location.regionKey === item.key).map(location => String(location.key)),
    ((sfDetailP035)=>new SfProjectCopyText("/source_5f4c3a9f22ace152ea352f4a",`region ${sfDetailP035} locations`,{p0:sfDetailP035}))(sfCopyParameter(String(item.key))),
  ))
  regions.forEach((item, index) => {
    if (!strings(item.locationKeys, `world.regions[${index}].locationKeys`).length) fail(((sfDetailP036)=>new SfProjectCopyText("/source_5074d1345181219685347987",`world.regions[${sfDetailP036}] 至少需要一个地点`,{p0:sfDetailP036}))(sfCopyParameter(index)))
  })
  edges.forEach((item, index) => {
    const from = key(item.fromLocationKey, `world.edges[${index}].fromLocationKey`); const to = key(item.toLocationKey, `world.edges[${index}].toLocationKey`)
    requireRef(from, locationKeys, new SfProjectCopyText("/source_087669718abba1b950102a33",'edge from')); requireRef(to, locationKeys, new SfProjectCopyText("/source_4d08f41d0e66c48d9d56fe15",'edge to')); if (from === to) fail(new SfProjectCopyText("/source_7b800595fa9c715ac7fb7854",'edge不能自连'))
    bool(item.bidirectional, `world.edges[${index}].bidirectional`); int(item.travelMinutes, `world.edges[${index}].travelMinutes`, 1, 1_000_000); strings(item.conditionKeys, `world.edges[${index}].conditionKeys`)
    if (!legacyWorldModule) {
      text(item.description, `world.edges[${index}].description`)
      enumValue(item.riskProfile, ['safe', 'ordinary', 'dangerous'], `world.edges[${index}].riskProfile`)
      if (!strings(item.sourceRefs, `world.edges[${index}].sourceRefs`, 'text').length) fail(((sfDetailP037)=>new SfProjectCopyText("/source_64576cda6d506b323d897492",`world.edges[${sfDetailP037}] 必须说明来源`,{p0:sfDetailP037}))(sfCopyParameter(index)))
    }
  })
  travelPoints.forEach((item, index) => { requireRef(key(item.locationKey, `world.fastTravelPoints[${index}].locationKey`), locationKeys, new SfProjectCopyText("/source_fdd156f96b8c5d75ce24131a",'fast travel location')); bool(item.unlockedByDefault, `world.fastTravelPoints[${index}].unlockedByDefault`); bool(item.canRespawn, `world.fastTravelPoints[${index}].canRespawn`) })
  travelPoints.filter(item => item.unlockedByDefault === true).forEach(item => {
    const location = locations.find(candidate => candidate.key === item.locationKey)!
    const initiallyVisited = worldHasLocationKnowledge
      ? location.initialKnowledge === 'visited' || location.initialKnowledge === 'familiar'
      : location.key === initialLocationKey
    if (!initiallyVisited) fail(((sfDetailP038)=>new SfProjectCopyText("/source_51b802c57bcc14fe10e68e24",`默认解锁快速旅行点所属地点必须已到访:${sfDetailP038}`,{p0:sfDetailP038}))(sfCopyParameter(String(item.key))))
  })
  // A world may place its first travel/respawn point away from the opening
  // scene. Combat still has the governed pre-battle retry checkpoint, while a
  // respawn destination becomes available only after the player has actually
  // visited and unlocked it. Requiring a default point here used to force
  // authors either to lie about a visit or to move the authored landmark.
  if (!travelPoints.some(item => item.canRespawn === true)) fail(new SfProjectCopyText("/source_5d671c8fe6035d012c493afd",'至少需要一个可在到访后用于复活的快速旅行点'))
  if (!legacyWorldModule) {
    const declaredTravelPointKeys = regions.map((item, index) => key(item.fastTravelPointKey, `world.regions[${index}].fastTravelPointKey`))
    requireSameKeys(declaredTravelPointKeys, [...travelPointKeys], new SfProjectCopyText("/source_82378d1f75ab9dd05be6200f",'region fast travel points'))
    regions.forEach((item, index) => {
      const point = travelPoints.find(candidate => candidate.key === item.fastTravelPointKey)!
      const pointRegionKey = locations.find(location => location.key === point.locationKey)?.regionKey
      if (pointRegionKey !== item.key) fail(((sfDetailP039)=>new SfProjectCopyText("/source_5e6e95f3ab4cc766f3aec3be",`world.regions[${sfDetailP039}].fastTravelPointKey不在本地区`,{p0:sfDetailP039}))(sfCopyParameter(index)))
    })
  }
  const structurallyReachable = new Set<string>([initialLocationKey])
  const frontier = [initialLocationKey]
  while (frontier.length) {
    const current = frontier.shift()!
    for (const edge of edges) {
      const destination = edge.fromLocationKey === current
        ? String(edge.toLocationKey)
        : edge.bidirectional === true && edge.toLocationKey === current ? String(edge.fromLocationKey) : null
      if (destination && !structurallyReachable.has(destination)) { structurallyReachable.add(destination); frontier.push(destination) }
    }
  }
  const unreachableLocationKeys = [...locationKeys].filter(locationKey => !structurallyReachable.has(locationKey))
  if (unreachableLocationKeys.length) fail(((sfDetailP040)=>new SfProjectCopyText("/source_adfc4325a79aef6099e10f95",`存在从初始地点结构不可达的地点:${sfDetailP040}`,{p0:sfDetailP040}))(sfCopyParameter(unreachableLocationKeys.sort().join(','))))

  if (worldHasLocationKnowledge) {
    const rank = { unknown: 0, heard: 1, visited: 2, familiar: 3 }
    locations.forEach((item, index) => {
      const region = regions.find(candidate => candidate.key === item.regionKey)!
      if (rank[item.initialKnowledge as keyof typeof rank] > rank[region.initialKnowledge as keyof typeof rank]) {
        fail(((sfDetailP041)=>new SfProjectCopyText("/source_34042ef752eadb021d9ebb96",`world.locations[${sfDetailP041}].initialKnowledge不能高于所属地区`,{p0:sfDetailP041}))(sfCopyParameter(index)))
      }
    })
    const initialLocation = locations.find(item => item.key === initialLocationKey)!
    if (!['visited', 'familiar'].includes(String(initialLocation.initialKnowledge))) fail(new SfProjectCopyText("/source_652278f240dced22a6224ac4",'initialLocation必须初始已到访'))
  }

  const normalizedWorld: TextOpenWorldParsedModulesV1['world'] = {
    version: 3,
    initialLocationKey,
    regions: regions.map(item => legacyWorldModule ? {
      key: String(item.key), title: String(item.title), description: String(item.description), theme: String(item.description),
      levelBand: { minimum: 1, maximum: 20 }, knowledgePolicy: 'title-on-heard',
      locationKeys: structuredClone(item.locationKeys) as string[],
      fastTravelPointKey: travelPoints.find(point => locations.find(location => location.key === point.locationKey)?.regionKey === item.key)?.key as string | undefined ?? null,
      initialKnowledge: item.initialKnowledge as TextOpenWorldParsedModulesV1['world']['regions'][number]['initialKnowledge'], sourceRefs: [], presentationRefs: [],
    } : structuredClone(item) as unknown as TextOpenWorldParsedModulesV1['world']['regions'][number]),
    locations: locations.map(item => legacyWorldModule ? {
      key: String(item.key), regionKey: String(item.regionKey), title: String(item.title), description: String(item.description),
      kind: item.kind as TextOpenWorldParsedModulesV1['world']['locations'][number]['kind'], tags: structuredClone(item.tags) as string[],
      purpose: String(item.description), functions: ['exploration'], earlyArrivalDescription: String(item.description),
      initialKnowledge: item.key === initialLocationKey ? 'visited' : 'unknown', sourceRefs: [], presentationRefs: [],
    } : worldHasLocationKnowledge
      ? structuredClone(item) as unknown as TextOpenWorldParsedModulesV1['world']['locations'][number]
      : {
          ...(structuredClone(item) as unknown as Omit<TextOpenWorldParsedModulesV1['world']['locations'][number], 'initialKnowledge'>),
          initialKnowledge: item.key === initialLocationKey ? 'visited' : 'unknown',
        }),
    edges: edges.map(item => legacyWorldModule ? {
      key: String(item.key), fromLocationKey: String(item.fromLocationKey), toLocationKey: String(item.toLocationKey),
      bidirectional: Boolean(item.bidirectional), travelMinutes: Number(item.travelMinutes), conditionKeys: structuredClone(item.conditionKeys) as string[],
      description: '由旧版地图迁移的道路。', riskProfile: 'ordinary', sourceRefs: [],
    } : structuredClone(item) as unknown as TextOpenWorldParsedModulesV1['world']['edges'][number]),
    fastTravelPoints: structuredClone(travelPoints) as unknown as TextOpenWorldParsedModulesV1['world']['fastTravelPoints'],
  }

  const actors = versioned(packageValue, 'actors', [1, 2, 3])
  const legacyActorModule = Number(actors.version) < 2
  const actorLifecycleModule = Number(actors.version) >= 3
  exact(actors, actorLifecycleModule
    ? ['version', 'player', 'factions', 'actors', 'schedules', 'serviceContinuity']
    : ['version', 'player', 'factions', 'actors', 'schedules'], 'actors')
  const player = playerDefinition(actors.player)
  const build = row(player.build, 'actors.player.build')
  const factions = catalog(actors.factions, 'actors.factions', ['key', 'title', 'description'])
  const actorRows = catalog(actors.actors, 'actors.actors', actorLifecycleModule
    ? ['key', 'tier', 'name', 'biography', 'portrayal', 'factionKey', 'homeLocationKey', 'protected', 'mortalityPolicy', 'serviceKeys', 'scheduleKey']
    : ['key', 'tier', 'name', 'biography', 'portrayal', 'factionKey', 'homeLocationKey', 'protected', 'serviceKeys', 'scheduleKey'])
    .map(item => actorLifecycleModule ? item : { ...item, mortalityPolicy: item.protected ? 'protected' : 'mortal' })
  const scheduleRows = catalog(actors.schedules, 'actors.schedules', ['key', 'actorKey', 'entries'])
  const serviceContinuityRows = actorLifecycleModule
    ? catalog(actors.serviceContinuity, 'actors.serviceContinuity', ['key', 'ownerActorKey', 'serviceKey', 'policy', 'replacementActorKey', 'replacementServiceKey'])
    : actorRows.flatMap(actor => strings(actor.serviceKeys, ((sfDetailP042)=>new SfProjectCopyText("/source_ba301f486a2fce9aff74e38c",`actor ${sfDetailP042} serviceKeys`,{p0:sfDetailP042}))(sfCopyParameter(String(actor.key)))).map(serviceKey => ({
        key: `service-continuity.${serviceKey}`,
        ownerActorKey: actor.key,
        serviceKey,
        policy: 'disappear-on-owner-death',
        replacementActorKey: null,
        replacementServiceKey: null,
      })))
  const schedules: Row[] = scheduleRows.map((item, index) => ({
    ...item,
    entries: array(item.entries, `actors.schedules[${index}].entries`, 100).map((entry, entryIndex) => {
      const parsed = row(entry, `actors.schedules[${index}].entries[${entryIndex}]`)
      exact(parsed, legacyActorModule ? ['timePeriodKey', 'locationKey', 'activity'] : ['timePeriodKey', 'locationKey', 'activity', 'availableServiceKeys'], `actors.schedules[${index}].entries[${entryIndex}]`)
      return legacyActorModule
        ? { ...parsed, availableServiceKeys: structuredClone(actorRows.find(actor => actor.key === item.actorKey)?.serviceKeys ?? []) }
        : parsed
    }),
  }))
  const factionKeys = keysOf(factions, 'actors.factions'); const actorKeys = keysOf(actorRows, 'actors.actors'); const scheduleKeys = keysOf(schedules, 'actors.schedules')
  keysOf(serviceContinuityRows, 'actors.serviceContinuity')
  factions.forEach((item, index) => { text(item.title, `actors.factions[${index}].title`, 2_000); text(item.description, `actors.factions[${index}].description`) })
  actorRows.forEach((item, index) => {
    const tier = enumValue(item.tier, ['mainline', 'significant', 'resident', 'transient'], `actors.actors[${index}].tier`)
    text(item.name, `actors.actors[${index}].name`, 2_000); text(item.biography, `actors.actors[${index}].biography`); text(item.portrayal, `actors.actors[${index}].portrayal`)
    requireRef(nullableKey(item.factionKey, `actors.actors[${index}].factionKey`), factionKeys, new SfProjectCopyText("/source_533fdb19283c2d99e980094b",'actor faction')); requireRef(key(item.homeLocationKey, `actors.actors[${index}].homeLocationKey`), locationKeys, new SfProjectCopyText("/source_4d580afa037d3df6724935c9",'actor home'))
    const protectedActor = bool(item.protected, `actors.actors[${index}].protected`)
    const mortalityPolicy = enumValue(item.mortalityPolicy, ['protected', 'story-only', 'mortal', 'despawn-on-resolution'], `actors.actors[${index}].mortalityPolicy`)
    if (protectedActor !== (mortalityPolicy === 'protected')) fail(((sfDetailP043)=>new SfProjectCopyText("/source_e97c4785207eb69ce7d8e549",`actors.actors[${sfDetailP043}] protected与mortalityPolicy不一致`,{p0:sfDetailP043}))(sfCopyParameter(index)))
    if (tier === 'mainline' && mortalityPolicy !== 'protected') fail(((sfDetailP044)=>new SfProjectCopyText("/source_2d5abdadd85898a0ef381a37",`主线关键Actor必须使用protected死亡策略:${sfDetailP044}`,{p0:sfDetailP044}))(sfCopyParameter(String(item.key))))
    strings(item.serviceKeys, `actors.actors[${index}].serviceKeys`); requireRef(nullableKey(item.scheduleKey, `actors.actors[${index}].scheduleKey`), scheduleKeys, new SfProjectCopyText("/source_a6f665f72ede59bbd8d02bd8",'actor schedule'))
  })
  schedules.forEach((item, index) => { requireRef(key(item.actorKey, `actors.schedules[${index}].actorKey`), actorKeys, new SfProjectCopyText("/source_9b6dff12cb5a9efaa470c924",'schedule actor')); array(item.entries, `actors.schedules[${index}].entries`, 100).forEach((entry, entryIndex) => { const parsed = row(entry, `actors.schedules[${index}].entries[${entryIndex}]`); key(parsed.timePeriodKey, new SfProjectCopyText("/source_2cef4a2ab5193221135be73b",'schedule timePeriodKey')); requireRef(key(parsed.locationKey, new SfProjectCopyText("/source_987efb1472dff5b4a40f5ec1",'schedule locationKey')), locationKeys, new SfProjectCopyText("/source_9050cd0859363d6d0158dae3",'schedule location')); text(parsed.activity, new SfProjectCopyText("/source_60324d51d99eb7a7bff9a78b",'schedule activity'), 2_000); strings(parsed.availableServiceKeys, `actors.schedules[${index}].entries[${entryIndex}].availableServiceKeys`) }) })
  actorRows.forEach((item, index) => {
    const scheduleKey = nullableKey(item.scheduleKey, `actors.actors[${index}].scheduleKey`)
    if (scheduleKey && schedules.find(schedule => schedule.key === scheduleKey)?.actorKey !== item.key) fail(((sfDetailP045)=>new SfProjectCopyText("/source_033e8a0ec5d771cfbafedff3",`actor/schedule反向引用不一致:${sfDetailP045}`,{p0:sfDetailP045}))(sfCopyParameter(String(item.key))))
  })
  schedules.forEach(item => {
    if (actorRows.find(actor => actor.key === item.actorKey)?.scheduleKey !== item.key) fail(((sfDetailP046)=>new SfProjectCopyText("/source_38a2e526ce31bc135f0a71e3",`schedule/actor反向引用不一致:${sfDetailP046}`,{p0:sfDetailP046}))(sfCopyParameter(String(item.key))))
  })

  const actions = versioned(packageValue, 'actions', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21])
  const modernActionModule = Number(actions.version) >= 2
  const travelActionModule = Number(actions.version) >= 3
  const fastTravelActionModule = Number(actions.version) >= 4
  const timeWeatherActionModule = Number(actions.version) >= 5
  const actorScheduleActionModule = Number(actions.version) >= 6
  const actorLifecycleActionModule = Number(actions.version) >= 7
  const crimeActionModule = Number(actions.version) >= 8
  const combatStateActionModule = Number(actions.version) >= 9
  const combatOperationActionModule = Number(actions.version) >= 10
  const combatResolutionActionModule = Number(actions.version) >= 11
  const craftingActionModule = Number(actions.version) >= 12
  const economyActionModule = Number(actions.version) >= 13
  const directorActionModule = Number(actions.version) >= 14
  const inputBindingActionModule = Number(actions.version) >= 15
  const governedQuestLifecycleActionModule = Number(actions.version) >= 16
  const scaledCombatActionModule = Number(actions.version) >= 17
  const protectedStoryRevealActionModule = Number(actions.version) >= 18
  if (actorScheduleActionModule && legacyActorModule) fail(new SfProjectCopyText("/source_9e0b8ac918d1368900141edf",'Action v6必须搭配Actor v2'))
  if (actorLifecycleActionModule && !actorLifecycleModule) fail(new SfProjectCopyText("/source_3c374f43a28685319423aa24",'Action v7必须搭配Actor v3'))
  if (combatStateActionModule !== (packageValue.modules.combat.schemaVersion >= 2)) fail(new SfProjectCopyText("/source_64e654f33ac790248493a479",'Action v9+必须与Combat v2+一起发布'))
  if (inputBindingActionModule && !authoredNarrativeModule) fail(new SfProjectCopyText("/source_8a123a48e972d5857eb9be3a",'Action v15必须与Narrative v2一起发布'))
  exact(actions, inputBindingActionModule
    ? ['version', 'conditions', 'effects', 'actions', 'inputBindings']
    : ['version', 'conditions', 'effects', 'actions'], 'actions')
  const conditions = catalog(actions.conditions, 'actions.conditions', ['key', 'expression', 'failureMessage']); const effects = catalog(actions.effects, 'actions.effects', ['key', 'operation', 'payload']); const actionRows = catalog(actions.actions, 'actions.actions', ['key', 'category', 'label', 'description', 'actorScope', 'targetScope', 'locationKeys', 'requirementConditionKeys', 'costEffectKeys', 'successEffectKeys', 'failureEffectKeys', 'timeCostMinutes', 'confirmationPolicy', 'repeatPolicy', 'cooldownMinutes'])
  const conditionKeys = keysOf(conditions, 'actions.conditions'); const effectKeys = keysOf(effects, 'actions.effects'); const actionKeys = keysOf(actionRows, 'actions.actions')
  conditions.forEach((item, index) => { canonicalProductProductionJsonV2(item.expression); text(item.failureMessage, `actions.conditions[${index}].failureMessage`, 1_000) })
  normalizedWorld.edges.forEach((item, index) => requireRefs(item.conditionKeys, conditionKeys, `world.edges[${index}].conditionKeys`))
  effects.forEach((item, index) => { key(item.operation, `actions.effects[${index}].operation`); canonicalProductProductionJsonV2(item.payload) })
  actionRows.forEach((item, index) => { enumValue(item.category, ACTION_CATEGORIES, `actions.actions[${index}].category`); text(item.label, `actions.actions[${index}].label`, 2_000); text(item.description, `actions.actions[${index}].description`); enumValue(item.actorScope, ['player', 'system'], `actions.actions[${index}].actorScope`); enumValue(item.targetScope, ['none', 'actor', 'location', 'item', 'quest', 'vendor', 'encounter', 'combatant', 'recipe'], `actions.actions[${index}].targetScope`); requireRefs(strings(item.locationKeys, `actions.actions[${index}].locationKeys`), locationKeys, new SfProjectCopyText("/source_231bd564d049896c365a5e84",'action location')); requireRefs(strings(item.requirementConditionKeys, `actions.actions[${index}].requirementConditionKeys`), conditionKeys, new SfProjectCopyText("/source_8386478945b238cbeeb24419",'action condition')); requireRefs(strings(item.costEffectKeys, `actions.actions[${index}].costEffectKeys`), effectKeys, new SfProjectCopyText("/source_2324de02be9d477134e30ae2",'action cost effect')); requireRefs(strings(item.successEffectKeys, `actions.actions[${index}].successEffectKeys`), effectKeys, new SfProjectCopyText("/source_7c47116c0067caf31a4badf3",'action success effect')); requireRefs(strings(item.failureEffectKeys, `actions.actions[${index}].failureEffectKeys`), effectKeys, new SfProjectCopyText("/source_10a903087c941ddf95b5233e",'action failure effect')); int(item.timeCostMinutes, `actions.actions[${index}].timeCostMinutes`, 0, 1_000_000); enumValue(item.confirmationPolicy, ['never', 'high-risk', 'always'], `actions.actions[${index}].confirmationPolicy`); const repeatPolicy = enumValue(item.repeatPolicy, ['once', 'repeatable', 'cooldown'], `actions.actions[${index}].repeatPolicy`); const cooldown = item.cooldownMinutes == null ? null : int(item.cooldownMinutes, `actions.actions[${index}].cooldownMinutes`, 1, 1_000_000); if ((repeatPolicy === 'cooldown') !== (cooldown != null)) fail(((sfDetailP047)=>new SfProjectCopyText("/source_7f0f9e01c23a7781d7a25eb5",`actions.actions[${sfDetailP047}] cooldown策略不一致`,{p0:sfDetailP047}))(sfCopyParameter(index))) })
  if (!governedQuestLifecycleActionModule && actionRows.some(action => action.category === 'restart-quest')) {
    fail(new SfProjectCopyText("/source_bf63befdcb909d1633799e1f",'restart-quest需要Action v16'))
  }

  if (inputBindingActionModule) {
    const bindings = row(actions.inputBindings, 'actions.inputBindings')
    exact(bindings, ['sourceActionBindingsHash', 'actions', 'unmatchedNaturalLanguage', 'thresholds', 'governance'], 'actions.inputBindings')
    if (typeof bindings.sourceActionBindingsHash !== 'string' || !SHA256.test(bindings.sourceActionBindingsHash)) fail(new SfProjectCopyText("/source_3721edef68b52524feeab334",'actions.inputBindings.sourceActionBindingsHash无效'))
    const bindingRows = catalog(bindings.actions, 'actions.inputBindings.actions', [
      'key', 'order', 'actionKey', 'actionDefinitionHash', 'actorScope', 'category', 'targetScope',
      'systemAction', 'fixedChoiceKeys', 'naturalLanguage', 'resultAuthority',
    ])
    keysOf(bindingRows, 'actions.inputBindings.actions')
    const bindingActionKeys = bindingRows.map((binding, index) => key(binding.actionKey, `actions.inputBindings.actions[${index}].actionKey`))
    if (new Set(bindingActionKeys).size !== bindingActionKeys.length) fail(new SfProjectCopyText("/source_50d3311a7d496b73c7578d1c",'actions.inputBindings.actions.actionKey不能重复'))
    requireSameKeys(bindingActionKeys, [...actionKeys], new SfProjectCopyText("/source_8faa3f97e41eafa3ca2cf1b1",'Action input binding coverage'))
    const orders = bindingRows.map((binding, index) => int(binding.order, `actions.inputBindings.actions[${index}].order`, 1, 1_000_000))
    if (new Set(orders).size !== orders.length) fail(new SfProjectCopyText("/source_2bcda1e331939433c8a61f30",'actions.inputBindings.actions.order不能重复'))
    const combatCategories = new Set<TextOpenWorldActionCategoryV1>([
      'start-combat', 'continue-combat', 'combat-state-action', 'combat-reward-action',
      'combat-basic-attack', 'combat-skill', 'combat-item', 'combat-enemy-skill', 'escape',
    ])
    const normalizedExamples = new Set<string>()
    bindingRows.forEach((binding, index) => {
      const label = `actions.inputBindings.actions[${index}]`
      const actionKey = key(binding.actionKey, sfCopyPath(["",".actionKey"],[sfCopyParameter(label)]))
      const action = actionRows.find(candidate => candidate.key === actionKey) ?? fail(((sfDetailP048)=>new SfProjectCopyText("/source_ee324c0ca9bc3810b006ea6e",`${sfDetailP048}引用未知Action`,{p0:sfDetailP048}))(sfCopyParameter(label)))
      if (typeof binding.actionDefinitionHash !== 'string' || !SHA256.test(binding.actionDefinitionHash)) fail(((sfDetailP049)=>new SfProjectCopyText("/source_68caaeae962a8eb78bd9c077",`${sfDetailP049}.actionDefinitionHash无效`,{p0:sfDetailP049}))(sfCopyParameter(label)))
      if (enumValue(binding.actorScope, ['player', 'system'], sfCopyPath(["",".actorScope"],[sfCopyParameter(label)])) !== action.actorScope
        || enumValue(binding.category, ACTION_CATEGORIES, sfCopyPath(["",".category"],[sfCopyParameter(label)])) !== action.category
        || enumValue(binding.targetScope, ['none', 'actor', 'location', 'item', 'quest', 'vendor', 'encounter', 'combatant', 'recipe'], sfCopyPath(["",".targetScope"],[sfCopyParameter(label)])) !== action.targetScope) {
        fail(((sfDetailP050)=>new SfProjectCopyText("/source_33e877bd4c6934e589682c2c",`${sfDetailP050}没有精确绑定Action范围`,{p0:sfDetailP050}))(sfCopyParameter(label)))
      }
      const systemAction = row(binding.systemAction, sfCopyPath(["",".systemAction"],[sfCopyParameter(label)]))
      exact(systemAction, ['enabled', 'label', 'description', 'executionSource'], sfCopyPath(["",".systemAction"],[sfCopyParameter(label)]))
      const systemEnabled = bool(systemAction.enabled, sfCopyPath(["",".systemAction.enabled"],[sfCopyParameter(label)]))
      if (systemEnabled !== (action.actorScope === 'player') || systemAction.executionSource !== 'system-action'
        || text(systemAction.label, sfCopyPath(["",".systemAction.label"],[sfCopyParameter(label)]), 2_000) !== action.label
        || text(systemAction.description, sfCopyPath(["",".systemAction.description"],[sfCopyParameter(label)])) !== action.description) fail(((sfDetailP051)=>new SfProjectCopyText("/source_184d93fdc4ffc1e59b03b949",`${sfDetailP051}.systemAction没有复用同一Action`,{p0:sfDetailP051}))(sfCopyParameter(label)))
      const bindingChoiceKeys = strings(binding.fixedChoiceKeys, sfCopyPath(["",".fixedChoiceKeys"],[sfCopyParameter(label)]))
      requireRefs(bindingChoiceKeys, choiceKeys, sfCopyPath(["",".fixedChoiceKeys"],[sfCopyParameter(label)]))
      requireSameKeys(bindingChoiceKeys, fixedChoices.filter(choice => choice.actionKey === actionKey).map(choice => String(choice.key)), ((sfDetailP052)=>new SfProjectCopyText("/source_b3f72db38f96675acc0f6c25",`${sfDetailP052} fixed choices`,{p0:sfDetailP052}))(sfCopyParameter(label)))
      const naturalLanguage = row(binding.naturalLanguage, sfCopyPath(["",".naturalLanguage"],[sfCopyParameter(label)]))
      exact(naturalLanguage, [
        'mode', 'exampleUtterances', 'candidateMayOnlySelectThisAction', 'targetResolution', 'highConfidenceLowRisk',
        'highRiskOrIrreversible', 'lowConfidence', 'mayCreateAction', 'mayCreateQuest', 'mayCreateMapContent', 'mayWriteState',
      ], sfCopyPath(["",".naturalLanguage"],[sfCopyParameter(label)]))
      const mode = enumValue(naturalLanguage.mode, ['existing-action-candidate', 'disabled-system-only', 'disabled-combat-button-only'], sfCopyPath(["",".naturalLanguage.mode"],[sfCopyParameter(label)]))
      const expectedMode = action.actorScope === 'system' ? 'disabled-system-only'
        : combatCategories.has(action.category as TextOpenWorldActionCategoryV1) ? 'disabled-combat-button-only' : 'existing-action-candidate'
      if (mode !== expectedMode) fail(((sfDetailP053)=>new SfProjectCopyText("/source_9489e2d213c7fb7e148dd32e",`${sfDetailP053}.naturalLanguage.mode与Action边界不一致`,{p0:sfDetailP053}))(sfCopyParameter(label)))
      const examples = strings(naturalLanguage.exampleUtterances, sfCopyPath(["",".naturalLanguage.exampleUtterances"],[sfCopyParameter(label)]), 'text')
      if ((mode === 'existing-action-candidate' && examples.length !== 2) || (mode !== 'existing-action-candidate' && examples.length !== 0)) fail(((sfDetailP054)=>new SfProjectCopyText("/source_7d51a66ef0a0eba8af4bebd6",`${sfDetailP054}.naturalLanguage示例数量无效`,{p0:sfDetailP054}))(sfCopyParameter(label)))
      examples.forEach(example => {
        const normalized = example.toLocaleLowerCase('zh-CN')
        if (normalizedExamples.has(normalized)) fail(((sfDetailP055)=>new SfProjectCopyText("/source_a3a4164cb4a009b1aa506f77",`自然语言示例存在跨Action歧义重复:${sfDetailP055}`,{p0:sfDetailP055}))(sfCopyParameter(example)))
        normalizedExamples.add(normalized)
      })
      if (naturalLanguage.candidateMayOnlySelectThisAction !== true
        || naturalLanguage.targetResolution !== 'current-projection-valid-targets-only'
        || naturalLanguage.highConfidenceLowRisk !== 'execute-after-runtime-validation'
        || naturalLanguage.highRiskOrIrreversible !== 'require-explicit-confirmation'
        || naturalLanguage.lowConfidence !== 'respond-and-recommend-formal-actions'
        || naturalLanguage.mayCreateAction !== false || naturalLanguage.mayCreateQuest !== false
        || naturalLanguage.mayCreateMapContent !== false || naturalLanguage.mayWriteState !== false) fail(((sfDetailP056)=>new SfProjectCopyText("/source_781ea31ed13bcd3a2dce14ba",`${sfDetailP056}.naturalLanguage越过首版自由演绎边界`,{p0:sfDetailP056}))(sfCopyParameter(label)))
      const authority = row(binding.resultAuthority, sfCopyPath(["",".resultAuthority"],[sfCopyParameter(label)]))
      exact(authority, ['artifactKey', 'collection', 'actionKey', 'actionDefinitionHash'], sfCopyPath(["",".resultAuthority"],[sfCopyParameter(label)]))
      if (authority.artifactKey !== 'text-open-world.quest-design-documents' || authority.collection !== 'actions'
        || authority.actionKey !== actionKey || authority.actionDefinitionHash !== binding.actionDefinitionHash) fail(((sfDetailP057)=>new SfProjectCopyText("/source_6243fc9c81f40d458f1cacd8",`${sfDetailP057}.resultAuthority没有指向同一Action`,{p0:sfDetailP057}))(sfCopyParameter(label)))
    })
    const unmatched = row(bindings.unmatchedNaturalLanguage, 'actions.inputBindings.unmatchedNaturalLanguage')
    exact(unmatched, ['policy', 'impossibleActionPolicy', 'customSolutionPolicy', 'stateMutationAllowed'], 'actions.inputBindings.unmatchedNaturalLanguage')
    if (unmatched.policy !== 'natural-response-then-formal-action-redirect'
      || unmatched.impossibleActionPolicy !== 'explicit-decline-with-in-world-alternative'
      || unmatched.customSolutionPolicy !== 'future-extension-disabled' || unmatched.stateMutationAllowed !== false) fail(new SfProjectCopyText("/source_38f19eca07dd643838922a8e",'actions.inputBindings.unmatchedNaturalLanguage越过首版边界'))
    const thresholds = row(bindings.thresholds, 'actions.inputBindings.thresholds')
    exact(thresholds, ['directExecutionMinimumConfidence', 'recommendationMinimumConfidence'], 'actions.inputBindings.thresholds')
    if (thresholds.directExecutionMinimumConfidence !== 0.9 || thresholds.recommendationMinimumConfidence !== 0.55) fail(new SfProjectCopyText("/source_4a8f9607ef17c85588f8e6de",'actions.inputBindings.thresholds必须使用已批准阈值'))
    const governance = row(bindings.governance, 'actions.inputBindings.governance')
    exact(governance, [
      'singleResultSource', 'allThreeInputsUseActionRegistry', 'modelCannotCreateActionOrResult', 'combatFreeTextDisabled',
      'lowConfidenceNeverExecutes', 'irreversibleActionsRequireConfirmation', 'runtimeProjectionValidationRequired',
    ], 'actions.inputBindings.governance')
    Object.entries(governance).forEach(([field, value]) => { if (value !== true) fail(((sfDetailP058)=>new SfProjectCopyText("/source_53edfca24faeb46b8969f1ef",`actions.inputBindings.governance.${sfDetailP058}必须为true`,{p0:sfDetailP058}))(sfCopyParameter(field))) })
  }

  if (travelActionModule) {
    const travelActions = actionRows.filter(action => action.category === 'travel')
    // Count the already validated keys once; scanning every action for every
    // effect makes large frozen maps repeatedly block the player main thread.
    const travelEffectOwnerCounts = new Map<string, number>()
    const routeKeys = travelActions.map(action => {
      const label = ((p0) => new SfProjectCopyText('/source_30bfeffa7f8c38aa12ecd8dd', `travel action ${p0}`, { p0 }))(String(action.key))
      const origins = strings(action.locationKeys, sfCopyPath(["",".locationKeys"],[sfCopyParameter(label)]))
      const successEffectKeys = strings(action.successEffectKeys, sfCopyPath(["",".successEffectKeys"],[sfCopyParameter(label)]))
      for (const effectKey of successEffectKeys) {
        travelEffectOwnerCounts.set(effectKey, (travelEffectOwnerCounts.get(effectKey) ?? 0) + 1)
      }
      const successEffects = successEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
      const operations = successEffects.map(effect => String(effect.operation))
      if (action.actorScope !== 'player' || action.targetScope !== 'location' || origins.length !== 1
        || strings(action.costEffectKeys, sfCopyPath(["",".costEffectKeys"],[sfCopyParameter(label)])).length
        || strings(action.failureEffectKeys, sfCopyPath(["",".failureEffectKeys"],[sfCopyParameter(label)])).length
        || operations.join(',') !== 'start-travel,advance-time,enter-location'
        || action.confirmationPolicy !== 'never' || action.repeatPolicy !== 'repeatable'
        || action.cooldownMinutes != null) fail(((sfDetailP059)=>new SfProjectCopyText("/source_f31c2ca2f0420ee2b207881c",`${sfDetailP059}合同无效`,{p0:sfDetailP059}))(sfCopyParameter(label)))
      const startPayload = row(successEffects[0].payload, `${label}.start-travel`)
      const timePayload = row(successEffects[1].payload, `${label}.advance-time`)
      const enterPayload = row(successEffects[2].payload, `${label}.enter-location`)
      const edgeKey = key(startPayload.edgeKey, sfCopyPath(["",".edgeKey"],[sfCopyParameter(label)]))
      const edge = normalizedWorld.edges.find(candidate => candidate.key === edgeKey) ?? fail(((sfDetailP060)=>new SfProjectCopyText("/source_df1dd1ebe05327acff779792",`${sfDetailP060}道路不存在`,{p0:sfDetailP060}))(sfCopyParameter(label)))
      const originLocationKey = origins[0]
      const destinationLocationKey = key(startPayload.destinationLocationKey, sfCopyPath(["",".destinationLocationKey"],[sfCopyParameter(label)]))
      const directionAllowed = edge.fromLocationKey === originLocationKey && edge.toLocationKey === destinationLocationKey
        || edge.bidirectional && edge.toLocationKey === originLocationKey && edge.fromLocationKey === destinationLocationKey
      if (!directionAllowed || enterPayload.locationKey !== destinationLocationKey
        || timePayload.minutes !== edge.travelMinutes || action.timeCostMinutes !== edge.travelMinutes) fail(((sfDetailP061)=>new SfProjectCopyText("/source_7a6665c854d05cb5d3ac604b",`${sfDetailP061}道路方向、目标或耗时不一致`,{p0:sfDetailP061}))(sfCopyParameter(label)))
      requireSameKeys(strings(action.requirementConditionKeys, sfCopyPath(["",".requirements"],[sfCopyParameter(label)])), edge.conditionKeys, ((sfDetailP062)=>new SfProjectCopyText("/source_764c4305e330336155e99a6c",`${sfDetailP062}道路条件`,{p0:sfDetailP062}))(sfCopyParameter(label)))
      return `${edgeKey}:${originLocationKey}->${destinationLocationKey}`
    })
    const expectedRouteKeys = normalizedWorld.edges.flatMap(edge => [
      `${edge.key}:${edge.fromLocationKey}->${edge.toLocationKey}`,
      ...(edge.bidirectional ? [`${edge.key}:${edge.toLocationKey}->${edge.fromLocationKey}`] : []),
    ])
    requireSameKeys(routeKeys, expectedRouteKeys, new SfProjectCopyText("/source_0b4db32a80b0948b21695cdc",'普通旅行Action路线覆盖'))
    effects.filter(effect => effect.operation === 'start-travel').forEach(effect => {
      if (travelEffectOwnerCounts.get(String(effect.key)) !== 1) fail(((sfDetailP063)=>new SfProjectCopyText("/source_0d17564d5192c90ae8cc8f45",`start-travel Effect必须且只能属于一个普通旅行Action:${sfDetailP063}`,{p0:sfDetailP063}))(sfCopyParameter(String(effect.key))))
    })
    actionRows.filter(action => action.category !== 'travel').forEach(action => {
      const referenced = [...strings(action.costEffectKeys, ((sfDetailP064)=>new SfProjectCopyText("/source_81205abf622782580ddc2524",`action ${sfDetailP064} costs`,{p0:sfDetailP064}))(sfCopyParameter(String(action.key)))), ...strings(action.successEffectKeys, ((sfDetailP065)=>new SfProjectCopyText("/source_ccef780292bf459bc7f43ada",`action ${sfDetailP065} success`,{p0:sfDetailP065}))(sfCopyParameter(String(action.key)))), ...strings(action.failureEffectKeys, ((sfDetailP066)=>new SfProjectCopyText("/source_1cfd966c20fa1600c68d3be7",`action ${sfDetailP066} failures`,{p0:sfDetailP066}))(sfCopyParameter(String(action.key))))]
        .map(effectKey => effects.find(effect => effect.key === effectKey)!)
      if (referenced.some(effect => effect.operation === 'start-travel')) fail(((sfDetailP067)=>new SfProjectCopyText("/source_478263011198772dc4e47d4c",`start-travel只能由普通旅行Action引用:${sfDetailP067}`,{p0:sfDetailP067}))(sfCopyParameter(String(action.key))))
    })
  }

  if (fastTravelActionModule) {
    const fastTravelActions = actionRows.filter(action => action.category === 'fast-travel')
    if (fastTravelActions.length !== 1) fail(new SfProjectCopyText("/source_3e0944cbe743911e777a2891",'Action v4必须且只能定义一个快速旅行Action'))
    const action = fastTravelActions[0]
    const successEffectKeys = strings(action.successEffectKeys, new SfProjectCopyText("/source_b4dacefcf4d01e105f068050",'fast travel action.successEffectKeys'))
    const successEffects = successEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
    if (action.actorScope !== 'player' || action.targetScope !== 'location'
      || strings(action.locationKeys, new SfProjectCopyText("/source_572b861b383412806bb89eac",'fast travel action.locationKeys')).length
      || strings(action.costEffectKeys, new SfProjectCopyText("/source_6b18d94232c608f406ef2767",'fast travel action.costEffectKeys')).length
      || strings(action.failureEffectKeys, new SfProjectCopyText("/source_20c8a91d2620bd07ab9014ca",'fast travel action.failureEffectKeys')).length
      || successEffects.length !== 1 || successEffects[0].operation !== 'fast-travel'
      || action.timeCostMinutes !== 0 || action.confirmationPolicy !== 'never'
      || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) fail(new SfProjectCopyText("/source_e3885148572b9298dbbc5024",'快速旅行Action合同无效'))
    const payload = row(successEffects[0].payload, new SfProjectCopyText("/source_2e38be7eef59f0a9b7f4986a",'fast travel effect.payload'))
    exact(payload, ['timeRatioNumerator', 'timeRatioDenominator', 'minimumMinutes'], new SfProjectCopyText("/source_2e38be7eef59f0a9b7f4986a",'fast travel effect.payload'))
    const numerator = int(payload.timeRatioNumerator, new SfProjectCopyText("/source_eb435f43c8791799407324f5",'fast travel effect.timeRatioNumerator'), 1, 1_000_000)
    const denominator = int(payload.timeRatioDenominator, new SfProjectCopyText("/source_dc826384ae9a13347836b096",'fast travel effect.timeRatioDenominator'), 1, 1_000_000)
    int(payload.minimumMinutes, new SfProjectCopyText("/source_38914ea7b30ec0a01ec77519",'fast travel effect.minimumMinutes'), 1, 1_000_000)
    if (numerator > denominator) fail(new SfProjectCopyText("/source_5b70e3245d9020a087bc5ba5",'快速旅行耗时比例不能高于普通路线'))
    const fastTravelEffects = effects.filter(effect => effect.operation === 'fast-travel')
    if (fastTravelEffects.length !== 1 || fastTravelEffects[0].key !== successEffects[0].key) fail(new SfProjectCopyText("/source_b2351d690e6deec852721696",'快速旅行Effect必须且只能属于快速旅行Action'))
    actionRows.filter(candidate => candidate.key !== action.key).forEach(candidate => {
      const referenced = [...strings(candidate.costEffectKeys, ((sfDetailP068)=>new SfProjectCopyText("/source_81205abf622782580ddc2524",`action ${sfDetailP068} costs`,{p0:sfDetailP068}))(sfCopyParameter(String(candidate.key)))), ...strings(candidate.successEffectKeys, ((sfDetailP069)=>new SfProjectCopyText("/source_ccef780292bf459bc7f43ada",`action ${sfDetailP069} success`,{p0:sfDetailP069}))(sfCopyParameter(String(candidate.key)))), ...strings(candidate.failureEffectKeys, ((sfDetailP070)=>new SfProjectCopyText("/source_1cfd966c20fa1600c68d3be7",`action ${sfDetailP070} failures`,{p0:sfDetailP070}))(sfCopyParameter(String(candidate.key))))]
      if (referenced.includes(String(successEffects[0].key))) fail(((sfDetailP071)=>new SfProjectCopyText("/source_637d63e882cc151b33a1f231",`fast-travel只能由快速旅行Action引用:${sfDetailP071}`,{p0:sfDetailP071}))(sfCopyParameter(String(candidate.key))))
    })
  }

  if (timeWeatherActionModule) {
    const weatherActions = actionRows.filter(action => action.category === 'weather-action')
    if (weatherActions.length !== 1) fail(new SfProjectCopyText("/source_7b2cecaf7f64a43d77ed2c9f",'Action v5必须且只能定义一个天气结算Action'))
    const action = weatherActions[0]
    const successEffectKeys = strings(action.successEffectKeys, new SfProjectCopyText("/source_ed8f3d04dfd6479fd7c3e7c9",'weather action.successEffectKeys'))
    const successEffects = successEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
    if (action.actorScope !== 'system' || action.targetScope !== 'none'
      || strings(action.locationKeys, new SfProjectCopyText("/source_fcc9af0369ac97888a6f553b",'weather action.locationKeys')).length
      || strings(action.requirementConditionKeys, new SfProjectCopyText("/source_8149efcb74ca36b3f91256e3",'weather action.requirementConditionKeys')).length
      || strings(action.costEffectKeys, new SfProjectCopyText("/source_b76e8481468b05e2c6165f3a",'weather action.costEffectKeys')).length
      || strings(action.failureEffectKeys, new SfProjectCopyText("/source_ce94dbd3d4058325476a29fc",'weather action.failureEffectKeys')).length
      || successEffects.length !== 1 || successEffects[0].operation !== 'settle-weather'
      || action.timeCostMinutes !== 0 || action.confirmationPolicy !== 'never'
      || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) fail(new SfProjectCopyText("/source_00b4b0b8e47dc0b69f0dc2d1",'天气结算Action合同无效'))
    const weatherEffects = effects.filter(effect => effect.operation === 'settle-weather')
    if (weatherEffects.length !== 1 || weatherEffects[0].key !== successEffects[0].key) fail(new SfProjectCopyText("/source_dee33608abd4887e2041e774",'天气结算Effect必须且只能属于天气结算Action'))
    exact(row(weatherEffects[0].payload, new SfProjectCopyText("/source_4df431aba3c623845233424a",'weather effect.payload')), [], new SfProjectCopyText("/source_4df431aba3c623845233424a",'weather effect.payload'))
    actionRows.filter(candidate => candidate.key !== action.key).forEach(candidate => {
      const referenced = [...strings(candidate.costEffectKeys, ((sfDetailP072)=>new SfProjectCopyText("/source_81205abf622782580ddc2524",`action ${sfDetailP072} costs`,{p0:sfDetailP072}))(sfCopyParameter(String(candidate.key)))), ...strings(candidate.successEffectKeys, ((sfDetailP073)=>new SfProjectCopyText("/source_ccef780292bf459bc7f43ada",`action ${sfDetailP073} success`,{p0:sfDetailP073}))(sfCopyParameter(String(candidate.key)))), ...strings(candidate.failureEffectKeys, ((sfDetailP074)=>new SfProjectCopyText("/source_1cfd966c20fa1600c68d3be7",`action ${sfDetailP074} failures`,{p0:sfDetailP074}))(sfCopyParameter(String(candidate.key))))]
      if (referenced.includes(String(successEffects[0].key))) fail(((sfDetailP075)=>new SfProjectCopyText("/source_fb98e49d3858964191862cf4",`settle-weather只能由天气结算Action引用:${sfDetailP075}`,{p0:sfDetailP075}))(sfCopyParameter(String(candidate.key))))
    })
    actionRows.filter(candidate => candidate.category !== 'fast-travel' && candidate.category !== 'weather-action').forEach(candidate => {
      const successEffects = strings(candidate.successEffectKeys, ((sfDetailP076)=>new SfProjectCopyText("/source_ccef780292bf459bc7f43ada",`action ${sfDetailP076} success`,{p0:sfDetailP076}))(sfCopyParameter(String(candidate.key)))).map(effectKey => effects.find(effect => effect.key === effectKey)!)
      const nonSuccessEffects = [...strings(candidate.costEffectKeys, ((sfDetailP077)=>new SfProjectCopyText("/source_81205abf622782580ddc2524",`action ${sfDetailP077} costs`,{p0:sfDetailP077}))(sfCopyParameter(String(candidate.key)))), ...strings(candidate.failureEffectKeys, ((sfDetailP078)=>new SfProjectCopyText("/source_1cfd966c20fa1600c68d3be7",`action ${sfDetailP078} failures`,{p0:sfDetailP078}))(sfCopyParameter(String(candidate.key))))]
        .map(effectKey => effects.find(effect => effect.key === effectKey)!)
      if (nonSuccessEffects.some(effect => effect.operation === 'advance-time')) fail(((sfDetailP079)=>new SfProjectCopyText("/source_7b664a381528e15b1e275de5",`世界时间只能在Action成功Effect中推进:${sfDetailP079}`,{p0:sfDetailP079}))(sfCopyParameter(String(candidate.key))))
      const timeEffects = successEffects.filter(effect => effect.operation === 'advance-time')
      const declaredMinutes = Number(candidate.timeCostMinutes)
      if (declaredMinutes === 0 && timeEffects.length) fail(((sfDetailP080)=>new SfProjectCopyText("/source_69e821f441508de863df02e5",`零耗时Action不能推进世界时间:${sfDetailP080}`,{p0:sfDetailP080}))(sfCopyParameter(String(candidate.key))))
      if (declaredMinutes > 0) {
        if (timeEffects.length !== 1 || row(timeEffects[0].payload, ((sfDetailP081)=>new SfProjectCopyText("/source_82591e1dfabb40f7ec826d10",`action ${sfDetailP081} time payload`,{p0:sfDetailP081}))(sfCopyParameter(String(candidate.key)))).minutes !== declaredMinutes) {
          fail(((sfDetailP082)=>new SfProjectCopyText("/source_c4faffaa335542b99d7ba94d",`Action声明耗时必须由唯一advance-time Effect落实:${sfDetailP082}`,{p0:sfDetailP082}))(sfCopyParameter(String(candidate.key))))
        }
      }
    })
  }

  if (actorScheduleActionModule) {
    const scheduleActions = actionRows.filter(action => action.category === 'actor-schedule-action')
    if (scheduleActions.length !== 1) fail(new SfProjectCopyText("/source_c6e38e7d4590034392318ed6",'Action v6必须且只能定义一个角色日程结算Action'))
    const action = scheduleActions[0]
    const successEffectKeys = strings(action.successEffectKeys, new SfProjectCopyText("/source_f2e5d699f53507ce535802c4",'actor schedule action.successEffectKeys'))
    const successEffects = successEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
    if (action.actorScope !== 'system' || action.targetScope !== 'none'
      || strings(action.locationKeys, new SfProjectCopyText("/source_2ece5ed86252d3c4fa9d5536",'actor schedule action.locationKeys')).length
      || strings(action.requirementConditionKeys, new SfProjectCopyText("/source_8490f048f5bec3970195c811",'actor schedule action.requirementConditionKeys')).length
      || strings(action.costEffectKeys, new SfProjectCopyText("/source_8895bd666991111f6c71722d",'actor schedule action.costEffectKeys')).length
      || strings(action.failureEffectKeys, new SfProjectCopyText("/source_2a3be0a8eec30de4e1e94c9c",'actor schedule action.failureEffectKeys')).length
      || successEffects.length !== 1 || successEffects[0].operation !== 'settle-actor-schedules'
      || action.timeCostMinutes !== 0 || action.confirmationPolicy !== 'never'
      || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) fail(new SfProjectCopyText("/source_eca69200680449721f0c4086",'角色日程结算Action合同无效'))
    const scheduleEffects = effects.filter(effect => effect.operation === 'settle-actor-schedules')
    if (scheduleEffects.length !== 1 || scheduleEffects[0].key !== successEffects[0].key) fail(new SfProjectCopyText("/source_b148e9102c79f4cb57f115ef",'角色日程结算Effect必须且只能属于角色日程结算Action'))
    exact(row(scheduleEffects[0].payload, new SfProjectCopyText("/source_ccae0093bcd24a1af55d6276",'actor schedule effect.payload')), [], new SfProjectCopyText("/source_ccae0093bcd24a1af55d6276",'actor schedule effect.payload'))
    actionRows.filter(candidate => candidate.key !== action.key).forEach(candidate => {
      const referenced = [...strings(candidate.costEffectKeys, ((sfDetailP083)=>new SfProjectCopyText("/source_81205abf622782580ddc2524",`action ${sfDetailP083} costs`,{p0:sfDetailP083}))(sfCopyParameter(String(candidate.key)))), ...strings(candidate.successEffectKeys, ((sfDetailP084)=>new SfProjectCopyText("/source_ccef780292bf459bc7f43ada",`action ${sfDetailP084} success`,{p0:sfDetailP084}))(sfCopyParameter(String(candidate.key)))), ...strings(candidate.failureEffectKeys, ((sfDetailP085)=>new SfProjectCopyText("/source_1cfd966c20fa1600c68d3be7",`action ${sfDetailP085} failures`,{p0:sfDetailP085}))(sfCopyParameter(String(candidate.key))))]
      if (referenced.includes(String(successEffects[0].key))) fail(((sfDetailP086)=>new SfProjectCopyText("/source_4f6b4bb570b22ee2b952c97e",`settle-actor-schedules只能由角色日程结算Action引用:${sfDetailP086}`,{p0:sfDetailP086}))(sfCopyParameter(String(candidate.key))))
    })
  }

  if (actorLifecycleActionModule) {
    const lifecycleEffects = effects.filter(effect => effect.operation === 'change-actor-state')
    lifecycleEffects.forEach(effect => {
      const payload = row(effect.payload, ((sfDetailP087)=>new SfProjectCopyText("/source_5cfa69094fb3d451d7a1baa9",`actor lifecycle effect ${sfDetailP087}.payload`,{p0:sfDetailP087}))(sfCopyParameter(String(effect.key))))
      exact(payload, ['actorKey', 'alive', 'present', 'locationKey', 'cause'], ((sfDetailP088)=>new SfProjectCopyText("/source_5cfa69094fb3d451d7a1baa9",`actor lifecycle effect ${sfDetailP088}.payload`,{p0:sfDetailP088}))(sfCopyParameter(String(effect.key))))
      const actorKey = key(payload.actorKey, ((sfDetailP089)=>new SfProjectCopyText("/source_6dd7254567433beabddea61e",`actor lifecycle effect ${sfDetailP089}.actorKey`,{p0:sfDetailP089}))(sfCopyParameter(String(effect.key))))
      requireRef(actorKey, actorKeys, new SfProjectCopyText("/source_738ff5d97791d606bc139a59",'actor lifecycle effect actor'))
      if (payload.alive !== null) bool(payload.alive, ((sfDetailP090)=>new SfProjectCopyText("/source_f6152bbaa2c43231628befa3",`actor lifecycle effect ${sfDetailP090}.alive`,{p0:sfDetailP090}))(sfCopyParameter(String(effect.key))))
      if (payload.present !== null) bool(payload.present, ((sfDetailP091)=>new SfProjectCopyText("/source_3488f8c8898328d190d65c68",`actor lifecycle effect ${sfDetailP091}.present`,{p0:sfDetailP091}))(sfCopyParameter(String(effect.key))))
      requireRef(nullableKey(payload.locationKey, ((sfDetailP092)=>new SfProjectCopyText("/source_cda8c6d07fd4085e2f01e183",`actor lifecycle effect ${sfDetailP092}.locationKey`,{p0:sfDetailP092}))(sfCopyParameter(String(effect.key)))), locationKeys, new SfProjectCopyText("/source_c4199a4f81a935c2f1d3d99b",'actor lifecycle effect location'))
      const cause = enumValue(payload.cause, ['player-attack', 'story', 'random-event', 'resolution'], ((sfDetailP093)=>new SfProjectCopyText("/source_1f65e59a155f2d747816fef6",`actor lifecycle effect ${sfDetailP093}.cause`,{p0:sfDetailP093}))(sfCopyParameter(String(effect.key))))
      const definition = actorRows.find(actor => actor.key === actorKey)!
      if (payload.alive === false) {
        if (definition.mortalityPolicy === 'protected') fail(((sfDetailP094)=>new SfProjectCopyText("/source_e4b66671d3b0c7fd440eb2ea",`受保护Actor不能配置死亡Effect:${sfDetailP094}`,{p0:sfDetailP094}))(sfCopyParameter(actorKey)))
        if (definition.mortalityPolicy === 'story-only' && cause !== 'story') fail(((sfDetailP095)=>new SfProjectCopyText("/source_7336dd0931162c09a0aefa38",`story-only Actor只能配置正式剧情死亡Effect:${sfDetailP095}`,{p0:sfDetailP095}))(sfCopyParameter(actorKey)))
        if (definition.mortalityPolicy === 'despawn-on-resolution') fail(((sfDetailP096)=>new SfProjectCopyText("/source_d22b4f22cb95ee8ae196070a",`临时Actor不能配置死亡Effect:${sfDetailP096}`,{p0:sfDetailP096}))(sfCopyParameter(actorKey)))
        if (definition.mortalityPolicy === 'mortal' && cause === 'resolution') fail(((sfDetailP097)=>new SfProjectCopyText("/source_ed4a380a5c3e94d2e8215911",`mortal Actor不能以事件退场原因写入死亡:${sfDetailP097}`,{p0:sfDetailP097}))(sfCopyParameter(actorKey)))
      }
      if (payload.alive !== false && payload.present === false) {
        if (definition.mortalityPolicy === 'protected') fail(((sfDetailP098)=>new SfProjectCopyText("/source_9659710b88308d9c561d554a",`受保护Actor不能配置退场Effect:${sfDetailP098}`,{p0:sfDetailP098}))(sfCopyParameter(actorKey)))
        if (definition.mortalityPolicy === 'despawn-on-resolution' && cause !== 'resolution') fail(((sfDetailP099)=>new SfProjectCopyText("/source_068438deff2cf2e022361dee",`临时Actor只能配置事件解决退场Effect:${sfDetailP099}`,{p0:sfDetailP099}))(sfCopyParameter(actorKey)))
        if (definition.mortalityPolicy !== 'despawn-on-resolution' && !['story', 'random-event'].includes(cause)) fail(((sfDetailP0100)=>new SfProjectCopyText("/source_8d51e949c674f160f1175bed",`常驻Actor退场Effect原因无效:${sfDetailP0100}`,{p0:sfDetailP0100}))(sfCopyParameter(actorKey)))
      }
    })
    actionRows.forEach(action => {
      const referencedEffectKeys = [
        ...strings(action.costEffectKeys, ((sfDetailP0101)=>new SfProjectCopyText("/source_81205abf622782580ddc2524",`action ${sfDetailP0101} costs`,{p0:sfDetailP0101}))(sfCopyParameter(String(action.key)))),
        ...strings(action.successEffectKeys, ((sfDetailP0102)=>new SfProjectCopyText("/source_ccef780292bf459bc7f43ada",`action ${sfDetailP0102} success`,{p0:sfDetailP0102}))(sfCopyParameter(String(action.key)))),
        ...strings(action.failureEffectKeys, ((sfDetailP0103)=>new SfProjectCopyText("/source_1cfd966c20fa1600c68d3be7",`action ${sfDetailP0103} failures`,{p0:sfDetailP0103}))(sfCopyParameter(String(action.key)))),
      ]
      const referenced = referencedEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
      const lifecycle = referenced.filter(effect => effect.operation === 'change-actor-state')
      if (!lifecycle.length) {
        if (action.category === 'attack-actor' || action.category === 'actor-state-action') fail(((sfDetailP0104)=>new SfProjectCopyText("/source_457f58ae7150f89b6a466af9",`角色状态Action缺少change-actor-state Effect:${sfDetailP0104}`,{p0:sfDetailP0104}))(sfCopyParameter(String(action.key))))
        return
      }
      if (lifecycle.length !== 1 || referenced.length !== 1 || !strings(action.successEffectKeys, ((sfDetailP0105)=>new SfProjectCopyText("/source_ccef780292bf459bc7f43ada",`action ${sfDetailP0105} success`,{p0:sfDetailP0105}))(sfCopyParameter(String(action.key)))).includes(String(lifecycle[0].key))) {
        fail(((sfDetailP0106)=>new SfProjectCopyText("/source_9f36e90b9036ddec48cac747",`角色状态Action必须只在成功分支绑定唯一change-actor-state Effect:${sfDetailP0106}`,{p0:sfDetailP0106}))(sfCopyParameter(String(action.key))))
      }
      const payload = row(lifecycle[0].payload, ((sfDetailP0107)=>new SfProjectCopyText("/source_e3dcda3114e6d589cc43dbbb",`action ${sfDetailP0107} actor state payload`,{p0:sfDetailP0107}))(sfCopyParameter(String(action.key))))
      const actorKey = key(payload.actorKey, ((sfDetailP0108)=>new SfProjectCopyText("/source_6906449990adddca5159d301",`action ${sfDetailP0108} actorKey`,{p0:sfDetailP0108}))(sfCopyParameter(String(action.key))))
      const definition = actorRows.find(actor => actor.key === actorKey)!
      if (payload.cause === 'player-attack') {
        if (action.category !== 'attack-actor' || action.actorScope !== 'player' || action.targetScope !== 'actor'
          || action.confirmationPolicy !== 'always' || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null
          || definition.mortalityPolicy !== 'mortal' || payload.alive !== false) fail(((sfDetailP0109)=>new SfProjectCopyText("/source_b08d2558dbd148980aff23aa",`玩家攻击Actor Action合同无效:${sfDetailP0109}`,{p0:sfDetailP0109}))(sfCopyParameter(String(action.key))))
      } else if (action.category !== 'actor-state-action' || action.actorScope !== 'system' || action.targetScope !== 'actor'
        || action.confirmationPolicy !== 'never' || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) {
        fail(((sfDetailP0110)=>new SfProjectCopyText("/source_394b2735e4796680f1d19fb5",`剧情或事件Actor状态Action合同无效:${sfDetailP0110}`,{p0:sfDetailP0110}))(sfCopyParameter(String(action.key))))
      }
    })
  }

  const quests = versioned(packageValue, 'quests', [1, 2])
  exact(quests, ['version', 'quests', 'stages', 'objectives'], 'quests')
  const legacyQuestModule = quests.version === 1
  if (governedQuestLifecycleActionModule && legacyQuestModule) fail(new SfProjectCopyText("/source_6cdce2ac683095d32f024d82",'Action v16必须搭配Quest v2'))
  const questRows = catalog(quests.quests, 'quests.quests', legacyQuestModule
    ? ['key', 'type', 'ownerKind', 'ownerKey', 'title', 'description', 'storylineKey', 'regionKeys', 'stageKeys', 'prerequisiteConditionKeys', 'rewardEffectKeys', 'lifecyclePolicy', 'timePolicy', 'expirationMinutes', 'repeatable', 'instantiationPolicy', 'initialStatus', 'estimatedMinutes', 'tags']
    : ['key', 'type', 'ownerKind', 'ownerKey', 'title', 'description', 'storylineKey', 'regionKeys', 'stageKeys', 'prerequisiteConditionKeys', 'rewardEffectKeys', 'rewardContractKey', 'claimActionKey', 'lifecyclePolicy', 'timePolicy', 'expirationMinutes', 'repeatable', 'instantiationPolicy', 'initialStatus', 'estimatedMinutes', 'tags'])
    .map(item => legacyQuestModule ? { ...item, rewardContractKey: null, claimActionKey: null } : item)
  const questStages = catalog(quests.stages, 'quests.stages', legacyQuestModule
    ? ['key', 'questKey', 'order', 'title', 'objectiveKeys', 'completionConditionKeys']
    : ['key', 'questKey', 'order', 'title', 'objectiveKeys', 'completionConditionKeys', 'completionActionKey'])
    .map(item => legacyQuestModule ? { ...item, completionActionKey: null } : item)
  const objectives = catalog(quests.objectives, 'quests.objectives', ['key', 'stageKey', 'title', 'optional', 'actionKeys'])
  const questKeys = keysOf(questRows, 'quests.quests'); const questStageKeys = keysOf(questStages, 'quests.stages'); const objectiveKeys = keysOf(objectives, 'quests.objectives')
  questRows.forEach((item, index) => {
    const label = `quests.quests[${index}]`
    const type = enumValue(item.type, QUEST_TYPES, sfCopyPath(["",".type"],[sfCopyParameter(label)]))
    if (String(item.key).length > 80) fail(((sfDetailP0111)=>new SfProjectCopyText("/source_4b465d5ae795ea3bd69f3ec2",`${sfDetailP0111}.key超过任务实例稳定引用预算`,{p0:sfDetailP0111}))(sfCopyParameter(label)))
    const ownerKind = enumValue(item.ownerKind, ['global', 'actor', 'faction', 'region', 'location'], sfCopyPath(["",".ownerKind"],[sfCopyParameter(label)]))
    const ownerKey = nullableKey(item.ownerKey, sfCopyPath(["",".ownerKey"],[sfCopyParameter(label)]))
    if (ownerKind === 'global') { if (ownerKey != null) fail(((sfDetailP0112)=>new SfProjectCopyText("/source_399622039632a0bcad040541",`${sfDetailP0112}全局任务不能设置ownerKey`,{p0:sfDetailP0112}))(sfCopyParameter(label))) }
    else {
      if (ownerKey == null) fail(((sfDetailP0113,sfDetailP17)=>new SfProjectCopyText("/source_5e3b2d54bd85d9bcfd02d294",`${sfDetailP0113}.${sfDetailP17}任务必须设置ownerKey`,{p0:sfDetailP0113,p1:sfDetailP17}))(sfCopyParameter(label),sfCopyParameter(ownerKind)))
      requireRef(ownerKey, ownerKind === 'actor' ? actorKeys : ownerKind === 'faction' ? factionKeys : ownerKind === 'region' ? regionKeys : locationKeys, ((sfDetailP0114)=>new SfProjectCopyText("/source_4c1b590d0c85e6b5a12c56cf",`quest ${sfDetailP0114} owner`,{p0:sfDetailP0114}))(sfCopyParameter(ownerKind)))
    }
    text(item.title, sfCopyPath(["",".title"],[sfCopyParameter(label)]), 2_000); text(item.description, sfCopyPath(["",".description"],[sfCopyParameter(label)]))
    const storylineKey = nullableKey(item.storylineKey, sfCopyPath(["",".storylineKey"],[sfCopyParameter(label)])); requireRef(storylineKey, storylineKeys, new SfProjectCopyText("/source_762110f895c8c4c6e919e423",'quest storyline'))
    if ((type === 'mainline' || type === 'significant') !== (storylineKey != null)) fail(((sfDetailP0115)=>new SfProjectCopyText("/source_cce246e589230807cebba8cb",`${sfDetailP0115}故事线绑定与叙事等级不一致`,{p0:sfDetailP0115}))(sfCopyParameter(label)))
    const ownedRegionKeys = strings(item.regionKeys, sfCopyPath(["",".regionKeys"],[sfCopyParameter(label)])); if (!ownedRegionKeys.length) fail(((sfDetailP0116)=>new SfProjectCopyText("/source_81535a99d32787a01a4cfb15",`${sfDetailP0116}.regionKeys不能为空`,{p0:sfDetailP0116}))(sfCopyParameter(label))); requireRefs(ownedRegionKeys, regionKeys, new SfProjectCopyText("/source_09c781feccae0f0994747b0c",'quest region'))
    requireRefs(strings(item.stageKeys, sfCopyPath(["",".stageKeys"],[sfCopyParameter(label)])), questStageKeys, new SfProjectCopyText("/source_06f156b37ff9cc8e138ee1ea",'quest stage'))
    requireRefs(strings(item.prerequisiteConditionKeys, sfCopyPath(["",".prerequisiteConditionKeys"],[sfCopyParameter(label)])), conditionKeys, new SfProjectCopyText("/source_e43ea71d1486488f2740b0fc",'quest condition'))
    requireRefs(strings(item.rewardEffectKeys, sfCopyPath(["",".rewardEffectKeys"],[sfCopyParameter(label)])), effectKeys, new SfProjectCopyText("/source_588eef0fb0409f1f63d50acb",'quest reward'))
    nullableKey(item.rewardContractKey, sfCopyPath(["",".rewardContractKey"],[sfCopyParameter(label)]))
    requireRef(nullableKey(item.claimActionKey, sfCopyPath(["",".claimActionKey"],[sfCopyParameter(label)])), actionKeys, new SfProjectCopyText("/source_6b1152c00cf767b401e6c530",'quest claim Action'))
    const policy = enumValue(item.lifecyclePolicy, QUEST_POLICIES, sfCopyPath(["",".lifecyclePolicy"],[sfCopyParameter(label)]))
    const timePolicy = enumValue(item.timePolicy, ['waits', 'timed'], sfCopyPath(["",".timePolicy"],[sfCopyParameter(label)]))
    const expiration = item.expirationMinutes == null ? null : int(item.expirationMinutes, sfCopyPath(["",".expirationMinutes"],[sfCopyParameter(label)]), 1, 1_000_000_000)
    if (policy === 'protected-wait' && expiration != null) fail(((sfDetailP0117)=>new SfProjectCopyText("/source_ec011cd3eea4204da842fe85",`${sfDetailP0117} protected-wait不能过期`,{p0:sfDetailP0117}))(sfCopyParameter(label)))
    if ((timePolicy === 'timed') !== (expiration != null)) fail(((sfDetailP0118)=>new SfProjectCopyText("/source_b5c22eb792e83eaae7cdcf02",`${sfDetailP0118}时间策略与expirationMinutes不一致`,{p0:sfDetailP0118}))(sfCopyParameter(label)))
    if ((type === 'mainline' || type === 'significant') && (policy !== 'protected-wait' || timePolicy !== 'waits')) fail(((sfDetailP0119)=>new SfProjectCopyText("/source_a3d49dda80a83c65b81d26f5",`${sfDetailP0119}重要任务必须受保护并等待玩家`,{p0:sfDetailP0119}))(sfCopyParameter(label)))
    const repeatable = bool(item.repeatable, sfCopyPath(["",".repeatable"],[sfCopyParameter(label)]))
    const instantiationPolicy = enumValue(item.instantiationPolicy, ['session-start', 'director'], sfCopyPath(["",".instantiationPolicy"],[sfCopyParameter(label)]))
    if (governedQuestLifecycleActionModule && policy === 'abandon-restart'
      && (type !== 'ordinary' || timePolicy !== 'waits' || instantiationPolicy !== 'session-start')) {
      fail(((sfDetailP0120)=>new SfProjectCopyText("/source_ab0680afdb376d33372eddb7",`${sfDetailP0120} Action v16只允许不限时固定普通任务重接`,{p0:sfDetailP0120}))(sfCopyParameter(label)))
    }
    const initialStatus = enumValue(item.initialStatus, ['locked', 'available', 'revealed'], sfCopyPath(["",".initialStatus"],[sfCopyParameter(label)]))
    if (type === 'template') {
      if (!repeatable || instantiationPolicy !== 'director' || initialStatus !== 'locked' || storylineKey != null) fail(((sfDetailP0121)=>new SfProjectCopyText("/source_6675e192068d598a4e46f118",`${sfDetailP0121}模板任务必须由Director重复实例化且不能直接开放`,{p0:sfDetailP0121}))(sfCopyParameter(label)))
    } else if (repeatable || instantiationPolicy !== 'session-start') fail(((sfDetailP0122)=>new SfProjectCopyText("/source_8ecae950794c75660d41fcba",`${sfDetailP0122}正式任务必须在Session开始时建立单一实例`,{p0:sfDetailP0122}))(sfCopyParameter(label)))
    int(item.estimatedMinutes, sfCopyPath(["",".estimatedMinutes"],[sfCopyParameter(label)]), 1, 100_000)
    strings(item.tags, sfCopyPath(["",".tags"],[sfCopyParameter(label)]), 'text')
  })
  questStages.forEach((item, index) => { requireRef(key(item.questKey, `quests.stages[${index}].questKey`), questKeys, new SfProjectCopyText("/source_258b87f4df0c4c66959165d5",'quest stage owner')); int(item.order, `quests.stages[${index}].order`, 0, 10_000); text(item.title, `quests.stages[${index}].title`, 2_000); requireRefs(strings(item.objectiveKeys, `quests.stages[${index}].objectiveKeys`), objectiveKeys, new SfProjectCopyText("/source_2cbeff721ca90ad8e9b09339",'quest objective')); requireRefs(strings(item.completionConditionKeys, `quests.stages[${index}].completionConditionKeys`), conditionKeys, new SfProjectCopyText("/source_b8d7efe4a8008477f2e74280",'quest completion condition')); requireRef(nullableKey(item.completionActionKey, `quests.stages[${index}].completionActionKey`), actionKeys, new SfProjectCopyText("/source_cf2f815b3e79d6bd7c5981e6",'quest stage completion Action')) })
  objectives.forEach((item, index) => { requireRef(key(item.stageKey, `quests.objectives[${index}].stageKey`), questStageKeys, new SfProjectCopyText("/source_d05422cb3eedb33753a3f875",'objective stage')); text(item.title, `quests.objectives[${index}].title`, 2_000); bool(item.optional, `quests.objectives[${index}].optional`); requireRefs(strings(item.actionKeys, `quests.objectives[${index}].actionKeys`), actionKeys, new SfProjectCopyText("/source_0289ed9ec22b3aa76f18de2e",'objective action')) })
  questRows.forEach((item, index) => requireSameKeys(
    strings(item.stageKeys, `quests.quests[${index}].stageKeys`),
    questStages.filter(stage => stage.questKey === item.key).map(stage => String(stage.key)),
    ((sfDetailP0123)=>new SfProjectCopyText("/source_7d0fa0fc7127c8f44a963aad",`quest ${sfDetailP0123} stages`,{p0:sfDetailP0123}))(sfCopyParameter(String(item.key))),
  ))
  questStages.forEach((item, index) => requireSameKeys(
    strings(item.objectiveKeys, `quests.stages[${index}].objectiveKeys`),
    objectives.filter(objective => objective.stageKey === item.key).map(objective => String(objective.key)),
    ((sfDetailP0124)=>new SfProjectCopyText("/source_88bf15160e59fb8eae15a881",`quest stage ${sfDetailP0124} objectives`,{p0:sfDetailP0124}))(sfCopyParameter(String(item.key))),
  ))
  narrativeStages.forEach((item, index) => requireRefs(strings(item.questKeys, `narrative.stages[${index}].questKeys`), questKeys, new SfProjectCopyText("/source_13ed83830b83b907a07c77d8",'narrative stage quest')))
  endings.forEach((item, index) => requireRefs(strings(item.conditionKeys, `narrative.endings[${index}].conditionKeys`), conditionKeys, new SfProjectCopyText("/source_46c0692f118ccd3cfe245fa8",'ending condition')))
  scenes.forEach((item, index) => { requireRef(key(item.locationKey, `narrative.scenes[${index}].locationKey`), locationKeys, new SfProjectCopyText("/source_5e211d879d232b02e5f1b08e",'scene location')); requireRefs(strings(item.participantKeys, `narrative.scenes[${index}].participantKeys`), actorKeys, new SfProjectCopyText("/source_48ad63ad3247bea7bcc32e29",'scene participant')); requireRefs(strings(item.actionKeys, `narrative.scenes[${index}].actionKeys`), actionKeys, new SfProjectCopyText("/source_573aa168153bb811368c283a",'scene action')) })
  fixedChoices.forEach((item, index) => requireRef(key(item.actionKey, `narrative.fixedChoices[${index}].actionKey`), actionKeys, new SfProjectCopyText("/source_c6979b6b358122c5d1f6c2c9",'fixed choice action')))
  scenes.forEach((item, index) => requireSameKeys(
    strings(item.fixedChoiceKeys, `narrative.scenes[${index}].fixedChoiceKeys`),
    fixedChoices.filter(choice => choice.sceneKey === item.key).map(choice => String(choice.key)),
    ((sfDetailP0125)=>new SfProjectCopyText("/source_f4685d9f2c851b0b92afc00d",`scene ${sfDetailP0125} choices`,{p0:sfDetailP0125}))(sfCopyParameter(String(item.key))),
  ))
  if (authoredNarrativeModule) {
    scenes.forEach((item, index) => {
      const label = `narrative.scenes[${index}]`
      const regionKey = key(item.regionKey, sfCopyPath(["",".regionKey"],[sfCopyParameter(label)]))
      const locationKey = key(item.locationKey, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)]))
      requireRef(regionKey, regionKeys, sfCopyPath(["",".regionKey"],[sfCopyParameter(label)]))
      if (normalizedWorld.locations.find(location => location.key === locationKey)?.regionKey !== regionKey) fail(((sfDetailP0126)=>new SfProjectCopyText("/source_b2c7b0952ca8add52e9b3ecf",`${sfDetailP0126}.regionKey与locationKey不一致`,{p0:sfDetailP0126}))(sfCopyParameter(label)))
      const questKey = nullableKey(item.questKey, sfCopyPath(["",".questKey"],[sfCopyParameter(label)]))
      const stageKey = nullableKey(item.stageKey, sfCopyPath(["",".stageKey"],[sfCopyParameter(label)]))
      const objectiveKey = nullableKey(item.objectiveKey, sfCopyPath(["",".objectiveKey"],[sfCopyParameter(label)]))
      const actorKey = nullableKey(item.actorKey, sfCopyPath(["",".actorKey"],[sfCopyParameter(label)]))
      requireRef(questKey, questKeys, sfCopyPath(["",".questKey"],[sfCopyParameter(label)])); requireRef(stageKey, questStageKeys, sfCopyPath(["",".stageKey"],[sfCopyParameter(label)]))
      requireRef(objectiveKey, objectiveKeys, sfCopyPath(["",".objectiveKey"],[sfCopyParameter(label)])); requireRef(actorKey, actorKeys, sfCopyPath(["",".actorKey"],[sfCopyParameter(label)]))
      if (stageKey && questStages.find(stage => stage.key === stageKey)?.questKey !== questKey) fail(((sfDetailP0127)=>new SfProjectCopyText("/source_6ee81173b1fd56745f2d45b4",`${sfDetailP0127}.stageKey不属于questKey`,{p0:sfDetailP0127}))(sfCopyParameter(label)))
      if (objectiveKey && objectives.find(objective => objective.key === objectiveKey)?.stageKey !== stageKey) fail(((sfDetailP0128)=>new SfProjectCopyText("/source_7199fa34ad2675839684ae9a",`${sfDetailP0128}.objectiveKey不属于stageKey`,{p0:sfDetailP0128}))(sfCopyParameter(label)))
      if (actorKey && !strings(item.participantKeys, sfCopyPath(["",".participantKeys"],[sfCopyParameter(label)])).includes(actorKey)) fail(((sfDetailP0129)=>new SfProjectCopyText("/source_12d8c20b1f6de5e8836ba7be",`${sfDetailP0129}.actorKey必须进入participantKeys`,{p0:sfDetailP0129}))(sfCopyParameter(label)))
      requireRefs(strings(item.forbiddenFutureObjectiveKeys, sfCopyPath(["",".forbiddenFutureObjectiveKeys"],[sfCopyParameter(label)])), objectiveKeys, sfCopyPath(["",".forbiddenFutureObjectiveKeys"],[sfCopyParameter(label)]))
      requireRefs(strings(item.availabilityConditionKeys, sfCopyPath(["",".availabilityConditionKeys"],[sfCopyParameter(label)])), conditionKeys, sfCopyPath(["",".availabilityConditionKeys"],[sfCopyParameter(label)]))
      requireSameKeys(
        strings(item.actionKeys, sfCopyPath(["",".actionKeys"],[sfCopyParameter(label)])),
        fixedChoices.filter(choice => choice.sceneKey === item.key).map(choice => String(choice.actionKey)),
        ((sfDetailP0130)=>new SfProjectCopyText("/source_6f3f17751fbd36246100b3e0",`${sfDetailP0130} Action/Choice result source`,{p0:sfDetailP0130}))(sfCopyParameter(label)),
      )
    })
    questRows.forEach(quest => {
      for (const sourceKind of ['quest-offer', 'quest-resolution'] as const) {
        if (scenes.filter(scene => scene.sourceKind === sourceKind && scene.questKey === quest.key).length !== 1) fail(((sfDetailP0131,sfDetailP18)=>new SfProjectCopyText("/source_1dcd49c7eb4c3965335e0ee2",`每个任务必须且只能有一个${sfDetailP0131}场景:${sfDetailP18}`,{p0:sfDetailP0131,p1:sfDetailP18}))(sfCopyParameter(sourceKind),sfCopyParameter(String(quest.key))))
      }
    })
    objectives.forEach(objective => {
      if (scenes.filter(scene => scene.sourceKind === 'quest-objective' && scene.objectiveKey === objective.key).length !== 1) fail(((sfDetailP0132)=>new SfProjectCopyText("/source_0a0d766ab527d4b2c8a3ec59",`每个任务目标必须且只能有一个场景:${sfDetailP0132}`,{p0:sfDetailP0132}))(sfCopyParameter(String(objective.key))))
    })
    actorRows.forEach(actor => {
      if (scenes.filter(scene => scene.sourceKind === 'actor-dialogue' && scene.actorKey === actor.key).length !== 1) fail(((sfDetailP0133)=>new SfProjectCopyText("/source_b8e18998b2e78869a3a47437",`每个Actor必须且只能有一个对话入口场景:${sfDetailP0133}`,{p0:sfDetailP0133}))(sfCopyParameter(String(actor.key))))
    })
  }
  narrativeStages.forEach(item => {
    const storyline = storylines.find(candidate => candidate.key === item.storylineKey)
    strings(item.questKeys, ((sfDetailP0134)=>new SfProjectCopyText("/source_dcf09121b7185a650ee08e89",`narrative stage ${sfDetailP0134} questKeys`,{p0:sfDetailP0134}))(sfCopyParameter(String(item.key)))).forEach(questKey => {
      const quest = questRows.find(candidate => candidate.key === questKey)
      if (!quest || !storyline || quest.storylineKey !== storyline.key || quest.type !== storyline.kind) fail(((sfDetailP0135,sfDetailP19)=>new SfProjectCopyText("/source_f03254e411560d70f30d2842",`叙事阶段与任务故事线不一致:${sfDetailP0135}:${sfDetailP19}`,{p0:sfDetailP0135,p1:sfDetailP19}))(sfCopyParameter(String(item.key)),sfCopyParameter(questKey)))
    })
  })
  questRows.filter(item => item.type === 'mainline' || item.type === 'significant').forEach(item => {
    const owners = narrativeStages.filter(stage => strings(stage.questKeys, ((sfDetailP0136)=>new SfProjectCopyText("/source_dcf09121b7185a650ee08e89",`narrative stage ${sfDetailP0136} questKeys`,{p0:sfDetailP0136}))(sfCopyParameter(String(stage.key)))).includes(String(item.key)))
    if (owners.length !== 1) fail(((sfDetailP0137)=>new SfProjectCopyText("/source_6ce45c579020fadd97fe790b",`重要任务必须且只能属于一个叙事阶段:${sfDetailP0137}`,{p0:sfDetailP0137}))(sfCopyParameter(String(item.key))))
  })
  const orderedMainQuestKeys = storylines.filter(item => item.kind === 'mainline').flatMap(storyline =>
    narrativeStages.filter(stage => stage.storylineKey === storyline.key).sort((left, right) => Number(left.order) - Number(right.order))
      .flatMap(stage => strings(stage.questKeys, ((sfDetailP0138)=>new SfProjectCopyText("/source_dcf09121b7185a650ee08e89",`narrative stage ${sfDetailP0138} questKeys`,{p0:sfDetailP0138}))(sfCopyParameter(String(stage.key))))))
  const initiallyRevealedMainQuestKeys = questRows.filter(item => item.type === 'mainline' && item.initialStatus === 'revealed').map(item => String(item.key))
  if (orderedMainQuestKeys.length && (initiallyRevealedMainQuestKeys.length !== 1 || initiallyRevealedMainQuestKeys[0] !== orderedMainQuestKeys[0])) {
    fail(new SfProjectCopyText("/source_8227e9f3b052b3ba63018d53",'严格顺序主线必须只揭示第一个任务定义'))
  }
  const recognitionOwners = assertTextOpenWorldMainlineRecognitionRuntimeContractV1({
    version: Number(actions.version), actions: actionRows, effects, conditions, quests: questRows, stages: questStages, objectives, factionKeys,
    otherModules: Object.entries(packageValue.modules).filter(([key]) => key !== 'actions').map(([, module]) => module.payload),
  })
  if (!legacyQuestModule) {
    objectives.forEach(objective => {
      const completers = strings(objective.actionKeys, ((sfDetailP0139)=>new SfProjectCopyText("/source_693aff1a00d2fbc7763ef7e0",`objective ${sfDetailP0139} actionKeys`,{p0:sfDetailP0139}))(sfCopyParameter(String(objective.key)))).map(actionKey => actionRows.find(action => action.key === actionKey)!)
        .filter(action => action.category === 'objective-action')
      if (!completers.length) fail(((sfDetailP0140)=>new SfProjectCopyText("/source_98f37e87257f6fed07df0ba3",`Objective必须至少绑定一个完成Action:${sfDetailP0140}`,{p0:sfDetailP0140}))(sfCopyParameter(String(objective.key))))
      completers.forEach(action => {
        const successEffects = strings(action.successEffectKeys, ((sfDetailP0141)=>new SfProjectCopyText("/source_e20bab21cdd4bcf1c76dfc40",`objective action ${sfDetailP0141} successEffectKeys`,{p0:sfDetailP0141}))(sfCopyParameter(String(action.key)))).map(effectKey => effects.find(effect => effect.key === effectKey)!)
        const completionEffects = successEffects.filter(effect => effect.operation === 'complete-objective')
        if (action.actorScope !== 'player' || action.targetScope !== 'quest'
          || (Number(actions.version) < 19 && strings(action.costEffectKeys, ((sfDetailP0142)=>new SfProjectCopyText("/source_0616eca9baf0ad407abe3168",`objective action ${sfDetailP0142} costEffectKeys`,{p0:sfDetailP0142}))(sfCopyParameter(String(action.key)))).length)
          || strings(action.failureEffectKeys, ((sfDetailP0143)=>new SfProjectCopyText("/source_e611c0705e06e8c299bf081f",`objective action ${sfDetailP0143} failureEffectKeys`,{p0:sfDetailP0143}))(sfCopyParameter(String(action.key)))).length
          || (successEffects.length !== 1 && !recognitionOwners.has(String(action.key))) || completionEffects.length !== 1
          || row(completionEffects[0].payload, ((sfDetailP0144)=>new SfProjectCopyText("/source_3cefc2f6c054f583f78ffa8f",`objective action ${sfDetailP0144} payload`,{p0:sfDetailP0144}))(sfCopyParameter(String(action.key)))).objectiveKey !== objective.key
          || action.confirmationPolicy !== 'never' || action.repeatPolicy !== 'repeatable') fail(((sfDetailP0145)=>new SfProjectCopyText("/source_91fc6b4c8840e10a7791cfa0",`Objective完成Action合同无效:${sfDetailP0145}`,{p0:sfDetailP0145}))(sfCopyParameter(String(action.key))))
      })
    })
    actionRows.filter(action => action.category === 'objective-action').forEach(action => {
      const owners = objectives.filter(objective => strings(objective.actionKeys, ((sfDetailP0146)=>new SfProjectCopyText("/source_693aff1a00d2fbc7763ef7e0",`objective ${sfDetailP0146} actionKeys`,{p0:sfDetailP0146}))(sfCopyParameter(String(objective.key)))).includes(String(action.key)))
      if (owners.length !== 1) fail(((sfDetailP0147)=>new SfProjectCopyText("/source_a9c6f416a645d674958a72de",`Objective Action必须且只能属于一个Objective:${sfDetailP0147}`,{p0:sfDetailP0147}))(sfCopyParameter(String(action.key))))
    })
    effects.filter(effect => effect.operation === 'complete-objective').forEach(effect => {
      const actionOwners = actionRows.filter(action => action.category === 'objective-action'
        && strings(action.successEffectKeys, ((sfDetailP0148)=>new SfProjectCopyText("/source_863691e89008145b38a513f5",`objective action ${sfDetailP0148} success effects`,{p0:sfDetailP0148}))(sfCopyParameter(String(action.key)))).includes(String(effect.key)))
      if (actionOwners.length !== 1) fail(((sfDetailP0149)=>new SfProjectCopyText("/source_d9410215b3cfb76f63301b88",`complete-objective Effect必须且只能属于一个Objective Action:${sfDetailP0149}`,{p0:sfDetailP0149}))(sfCopyParameter(String(effect.key))))
    })
    actionRows.forEach(action => {
      const referencedEffects = [...strings(action.costEffectKeys, ((sfDetailP0150)=>new SfProjectCopyText("/source_81205abf622782580ddc2524",`action ${sfDetailP0150} costs`,{p0:sfDetailP0150}))(sfCopyParameter(String(action.key)))), ...strings(action.successEffectKeys, ((sfDetailP0151)=>new SfProjectCopyText("/source_ccef780292bf459bc7f43ada",`action ${sfDetailP0151} success`,{p0:sfDetailP0151}))(sfCopyParameter(String(action.key)))), ...strings(action.failureEffectKeys, ((sfDetailP0152)=>new SfProjectCopyText("/source_1cfd966c20fa1600c68d3be7",`action ${sfDetailP0152} failures`,{p0:sfDetailP0152}))(sfCopyParameter(String(action.key))))]
        .map(effectKey => effects.find(effect => effect.key === effectKey)!)
      if (referencedEffects.some(effect => effect.operation === 'complete-objective') && action.category !== 'objective-action') fail(((sfDetailP0153)=>new SfProjectCopyText("/source_3079b414c0aed718e240b9b9",`complete-objective只能由Objective Action引用:${sfDetailP0153}`,{p0:sfDetailP0153}))(sfCopyParameter(String(action.key))))
    })
    questStages.forEach(stage => {
      const completionActionKey = key(stage.completionActionKey, ((sfDetailP0154)=>new SfProjectCopyText("/source_7f4a4dadabfe8909256caaa5",`quest stage ${sfDetailP0154} completionActionKey`,{p0:sfDetailP0154}))(sfCopyParameter(String(stage.key))))
      const action = actionRows.find(candidate => candidate.key === completionActionKey) ?? fail(((sfDetailP0155)=>new SfProjectCopyText("/source_80f8e1664cd29059cb6f6aeb",`Stage完成Action不存在:${sfDetailP0155}`,{p0:sfDetailP0155}))(sfCopyParameter(completionActionKey)))
      const quest = questRows.find(candidate => candidate.key === stage.questKey)!
      const orderedStages = strings(quest.stageKeys, ((sfDetailP0156)=>new SfProjectCopyText("/source_49373c0c76a4bccf732a4f28",`quest ${sfDetailP0156} stageKeys`,{p0:sfDetailP0156}))(sfCopyParameter(String(quest.key)))).map(stageKey => questStages.find(candidate => candidate.key === stageKey)!)
        .sort((left, right) => Number(left.order) - Number(right.order))
      const stageIndex = orderedStages.findIndex(candidate => candidate.key === stage.key)
      const expectedStatus = stageIndex === orderedStages.length - 1 ? 'completed' : 'active'
      const expectedStageKey = stageIndex === orderedStages.length - 1 ? stage.key : orderedStages[stageIndex + 1].key
      const successEffects = strings(action.successEffectKeys, ((sfDetailP0157)=>new SfProjectCopyText("/source_f7d8f0b79b87b0607adfa911",`stage action ${sfDetailP0157} successEffectKeys`,{p0:sfDetailP0157}))(sfCopyParameter(completionActionKey))).map(effectKey => effects.find(effect => effect.key === effectKey)!)
      const transitions = successEffects.filter(effect => effect.operation === 'transition-quest')
      const storyOutcomeEffects = successEffects.filter(effect => effect.operation !== 'transition-quest')
      const validStoryOutcomeSuffix = storyOutcomeEffects.length > 0
        && quest.type === 'significant'
        && expectedStatus === 'completed'
        && successEffects[0]?.operation === 'transition-quest'
        && storyOutcomeEffects.every(effect => String(effect.key).startsWith('effect.story-outcome.')
          && ['change-morality', 'change-faction-affinity', 'set-story-modifier', 'change-region-state', 'change-currency', 'grant-item']
            .includes(String(effect.operation)))
      const payload = transitions.length === 1 ? row(transitions[0].payload, ((sfDetailP0158)=>new SfProjectCopyText("/source_dde76bb0cc8345d0609538f4",`stage action ${sfDetailP0158} payload`,{p0:sfDetailP0158}))(sfCopyParameter(completionActionKey))) : null
      if (!payload || action.category !== 'quest-action' || action.actorScope !== 'system' || action.targetScope !== 'quest'
        || (successEffects.length !== 1 && !validStoryOutcomeSuffix)
        || transitions.length !== 1 || payload?.questKey !== quest.key
        || payload.status !== expectedStatus || payload.stageKey !== expectedStageKey) fail(((sfDetailP0159)=>new SfProjectCopyText("/source_299a736b3f304d59353c85e0",`Stage完成Action没有推进相邻Stage或完成任务:${sfDetailP0159}`,{p0:sfDetailP0159}))(sfCopyParameter(completionActionKey)))
      requireSameKeys(strings(action.requirementConditionKeys, ((sfDetailP0161)=>new SfProjectCopyText("/source_05d90ce6185ea478a0d5fdcf",`stage action ${sfDetailP0161} requirements`,{p0:sfDetailP0161}))(sfCopyParameter(completionActionKey))), strings(stage.completionConditionKeys, ((sfDetailP0162)=>new SfProjectCopyText("/source_b9793845ad1696c3eb594413",`stage ${sfDetailP0162} completion conditions`,{p0:sfDetailP0162}))(sfCopyParameter(String(stage.key)))), ((sfDetailP0160)=>new SfProjectCopyText("/source_b9793845ad1696c3eb594413",`stage ${sfDetailP0160} completion conditions`,{p0:sfDetailP0160}))(sfCopyParameter(String(stage.key))))
    })
  }
  actionRows.filter(action => ['accept-quest', 'restart-quest', 'abandon-quest'].includes(String(action.category))).forEach(action => {
    const label = ((p0) => new SfProjectCopyText('/source_4cf7ed042bcd559f05148874', `quest action ${p0}`, { p0 }))(String(action.key))
    if (action.actorScope !== 'player' || action.targetScope !== 'quest' || strings(action.costEffectKeys, sfCopyPath(["",".costEffectKeys"],[sfCopyParameter(label)])).length || strings(action.failureEffectKeys, sfCopyPath(["",".failureEffectKeys"],[sfCopyParameter(label)])).length) fail(((sfDetailP0163)=>new SfProjectCopyText("/source_a99185bddd0cca18fe5350fd",`${sfDetailP0163}必须是无cost/failure的玩家任务实例Action`,{p0:sfDetailP0163}))(sfCopyParameter(label)))
    const successEffects = strings(action.successEffectKeys, sfCopyPath(["",".successEffectKeys"],[sfCopyParameter(label)])).map(effectKey => effects.find(effect => effect.key === effectKey)!)
    const transitions = successEffects.filter(effect => effect.operation === 'transition-quest')
    const transitionPayloads = transitions.map(effect => row(effect.payload, `${label}.${String(effect.key)}.payload`))
    const definitionKeys = new Set(transitionPayloads.map(payload => String(payload.questKey)))
    if (definitionKeys.size !== 1) fail(((sfDetailP0164)=>new SfProjectCopyText("/source_87d3644bd922191dbe876003",`${sfDetailP0164}必须只绑定一个任务定义`,{p0:sfDetailP0164}))(sfCopyParameter(label)))
    const definition = questRows.find(quest => quest.key === [...definitionKeys][0]) ?? fail(((sfDetailP0165)=>new SfProjectCopyText("/source_7070950c6246deff49e8d633",`${sfDetailP0165}任务定义不存在`,{p0:sfDetailP0165}))(sfCopyParameter(label)))
    const learning = successEffects.filter(effect => effect.operation !== 'transition-quest')
    if (learning.length) {
      const hasCraftProof = (value: unknown, flagKey: string): boolean => {
        const expression = row(value, new SfProjectCopyText("/source_820db04b5ebbd067f0384f1c",'craft objective condition'))
        if (expression.op === 'world-flag') return expression.flagKey === flagKey && expression.value === true
        return ['all', 'any'].includes(String(expression.op))
          && array(expression.conditions, new SfProjectCopyText("/source_15d2f8c6d35db12937ab53f9",'craft objective conditions')).some(child => hasCraftProof(child, flagKey))
      }
      const requiredConditions = objectives.filter(objective => strings(definition.stageKeys, new SfProjectCopyText("/source_af5461cc8aaad38bdec57e6c",'craft quest stages')).includes(String(objective.stageKey)))
        .flatMap(objective => strings(objective.actionKeys, new SfProjectCopyText("/source_1cc0e311a858bbbaee614728",'craft objective actions')))
        .map(actionKey => actionRows.find(candidate => candidate.key === actionKey)!)
        .filter(candidate => candidate.category === 'objective-action')
        .flatMap(candidate => strings(candidate.requirementConditionKeys, new SfProjectCopyText("/source_dd7f83532f33acf01bac1909",'craft objective requirements')))
        .map(conditionKey => conditions.find(condition => condition.key === conditionKey)!.expression)
      if (Number(actions.version) < 19 || action.category === 'abandon-quest' || definition.type === 'template'
        || successEffects.slice(0, transitions.length).some(effect => effect.operation !== 'transition-quest')
        || learning.some(effect => {
          if (effect.operation !== 'learn-recipe') return true
          const payload = row(effect.payload, new SfProjectCopyText("/source_660f04011f27d66a0402a1b0",'quest recipe learning'))
          return effect.key !== `effect.learn.${String(payload.recipeKey)}`
            || !requiredConditions.some(condition => hasCraftProof(condition, `flag.fulfillment.recipe.${String(payload.recipeKey)}`))
        })) fail(((sfDetailP0166)=>new SfProjectCopyText("/source_814f853bf9ac29ee7b94ba27",`${sfDetailP0166}只能在任务迁移后解锁本任务实际制作目标所需配方`,{p0:sfDetailP0166}))(sfCopyParameter(label)))
    }
    if (action.category === 'accept-quest') {
      const orderedStages = strings(definition.stageKeys, sfCopyPath(["",".definition.stageKeys"],[sfCopyParameter(label)]))
        .map(stageKey => questStages.find(stage => stage.key === stageKey)!)
        .sort((left, right) => Number(left.order) - Number(right.order))
      if (transitionPayloads.length !== 2 || transitionPayloads[0].status !== 'accepted' || transitionPayloads[0].stageKey != null
        || transitionPayloads[1].status !== 'active' || !strings(definition.stageKeys, sfCopyPath(["",".definition.stageKeys"],[sfCopyParameter(label)])).includes(String(transitionPayloads[1].stageKey))
        || (governedQuestLifecycleActionModule && transitionPayloads[1].stageKey !== orderedStages[0]?.key)) fail(((sfDetailP0167)=>new SfProjectCopyText("/source_b9146347dc3ccca86d35cceb",`${sfDetailP0167}必须依次accept并激活第一Stage`,{p0:sfDetailP0167}))(sfCopyParameter(label)))
    } else if (action.category === 'restart-quest') {
      const orderedStages = strings(definition.stageKeys, sfCopyPath(["",".definition.stageKeys"],[sfCopyParameter(label)]))
        .map(stageKey => questStages.find(stage => stage.key === stageKey)!)
        .sort((left, right) => Number(left.order) - Number(right.order))
      const expected = [
        { status: 'available', stageKey: null }, { status: 'revealed', stageKey: null },
        { status: 'accepted', stageKey: null }, { status: 'active', stageKey: orderedStages[0]?.key ?? null },
      ]
      if (!governedQuestLifecycleActionModule
        || definition.type !== 'ordinary' || definition.lifecyclePolicy !== 'abandon-restart'
        || definition.timePolicy !== 'waits' || definition.instantiationPolicy !== 'session-start'
        || definition.initialStatus !== 'available'
        || canonicalProductProductionJsonV2(transitionPayloads.map(payload => ({ status: payload.status, stageKey: payload.stageKey })))
          !== canonicalProductProductionJsonV2(expected)) fail(((sfDetailP0168)=>new SfProjectCopyText("/source_c23f8027a0fccd6db180f582",`${sfDetailP0168}必须原子重启不限时固定普通任务`,{p0:sfDetailP0168}))(sfCopyParameter(label)))
    } else if (transitionPayloads.length !== 1 || transitionPayloads[0].status !== 'abandoned'
      || (transitionPayloads[0].stageKey != null
        && !strings(definition.stageKeys, sfCopyPath(["",".definition.stageKeys"],[sfCopyParameter(label)])).includes(String(transitionPayloads[0].stageKey)))
      || (transitionPayloads[0].stageKey == null && !governedQuestLifecycleActionModule)
      || ['mainline', 'significant'].includes(String(definition.type))) fail(((sfDetailP0169)=>new SfProjectCopyText("/source_b42e7faab1e3f529e181befd",`${sfDetailP0169}不能违反任务保护策略`,{p0:sfDetailP0169}))(sfCopyParameter(label)))
    if (action.confirmationPolicy !== (action.category === 'abandon-quest' ? 'always' : 'never') || action.repeatPolicy !== 'repeatable') fail(((sfDetailP0170)=>new SfProjectCopyText("/source_d8c4326d209c56b61bc03ef9",`${sfDetailP0170}确认或重复策略无效`,{p0:sfDetailP0170}))(sfCopyParameter(label)))
  })
  actionRows.forEach(action => {
    const allEffectKeys = [
      ...strings(action.costEffectKeys, `action ${String(action.key)}.costEffectKeys`),
      ...strings(action.successEffectKeys, `action ${String(action.key)}.successEffectKeys`),
      ...strings(action.failureEffectKeys, `action ${String(action.key)}.failureEffectKeys`),
    ]
    const transitions = allEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
      .filter(effect => effect.operation === 'transition-quest')
    if (!transitions.length) return
    const category = String(action.category)
    if (!['accept-quest', 'restart-quest', 'abandon-quest', 'quest-action'].includes(category)) fail(((sfDetailP0171)=>new SfProjectCopyText("/source_c22b63434ae35e1a9d589e76",`任务迁移Effect只能由任务生命周期Action引用:${sfDetailP0171}`,{p0:sfDetailP0171}))(sfCopyParameter(String(action.key))))
    if (category !== 'quest-action') return
    const label = ((p0) => new SfProjectCopyText('/source_c11fb6918255dfade186fb1c', `system quest action ${p0}`, { p0 }))(String(action.key))
    const successEffects = strings(action.successEffectKeys, sfCopyPath(["",".successEffectKeys"],[sfCopyParameter(label)]))
      .map(effectKey => effects.find(effect => effect.key === effectKey)!)
    const storyOutcomeEffects = successEffects.filter(effect => effect.operation !== 'transition-quest')
    const validStoryOutcomeSuffix = storyOutcomeEffects.length > 0
      && String(action.key).startsWith('action.advance.quest.significant.')
      && successEffects[0]?.operation === 'transition-quest'
      && storyOutcomeEffects.every(effect => String(effect.key).startsWith('effect.story-outcome.')
        && ['change-morality', 'change-faction-affinity', 'set-story-modifier', 'change-region-state', 'change-currency', 'grant-item']
          .includes(String(effect.operation)))
    if (action.actorScope !== 'system' || action.targetScope !== 'quest'
      || strings(action.costEffectKeys, sfCopyPath(["",".costEffectKeys"],[sfCopyParameter(label)])).length
      || strings(action.failureEffectKeys, sfCopyPath(["",".failureEffectKeys"],[sfCopyParameter(label)])).length
      || (transitions.length !== successEffects.length && !validStoryOutcomeSuffix)
      || action.confirmationPolicy !== 'never' || action.repeatPolicy !== 'repeatable') fail(((sfDetailP0172)=>new SfProjectCopyText("/source_f31c2ca2f0420ee2b207881c",`${sfDetailP0172}合同无效`,{p0:sfDetailP0172}))(sfCopyParameter(label)))
    const payloads = transitions.map(effect => row(effect.payload, `${label}.${String(effect.key)}.payload`))
    const definitionKeys = new Set(payloads.map(payload => String(payload.questKey)))
    if (definitionKeys.size !== 1) fail(((sfDetailP0173)=>new SfProjectCopyText("/source_0cfcd7a1c0a530819186cda1",`${sfDetailP0173}必须只迁移一个任务定义`,{p0:sfDetailP0173}))(sfCopyParameter(label)))
    const definition = questRows.find(quest => quest.key === [...definitionKeys][0]) ?? fail(((sfDetailP0174)=>new SfProjectCopyText("/source_7070950c6246deff49e8d633",`${sfDetailP0174}任务定义不存在`,{p0:sfDetailP0174}))(sfCopyParameter(label)))
    if (validStoryOutcomeSuffix && definition.type !== 'significant') fail(((sfDetailP0175)=>new SfProjectCopyText("/source_5ec3f7d02a15d4aa147e7c7b",`${sfDetailP0175}重要故事后果不能绑定到非重要任务`,{p0:sfDetailP0175}))(sfCopyParameter(label)))
    const targetStatuses = payloads.map(payload => String(payload.status))
    if (targetStatuses.includes('accepted') || targetStatuses.includes('abandoned')) fail(((sfDetailP0176)=>new SfProjectCopyText("/source_b2ffe2b6ed3ec9ae001c2c57",`${sfDetailP0176}不能代替玩家接取或放弃`,{p0:sfDetailP0176}))(sfCopyParameter(label)))
    if ((definition.type === 'mainline' || definition.type === 'significant')
      && targetStatuses.some(status => ['failed', 'expired', 'withdrawn'].includes(status))) fail(((sfDetailP0177)=>new SfProjectCopyText("/source_79ca93dfa4ad8e71dde90b3c",`${sfDetailP0177}不能破坏受保护故事线`,{p0:sfDetailP0177}))(sfCopyParameter(label)))
    if (targetStatuses.includes('expired') && definition.timePolicy !== 'timed') fail(((sfDetailP0178)=>new SfProjectCopyText("/source_25146de0fcb6ed2c80c2b9e9",`${sfDetailP0178}不能使非限时任务过期`,{p0:sfDetailP0178}))(sfCopyParameter(label)))
  })
  const trackingActions = actionRows.filter(action => action.category === 'track' || action.category === 'untrack')
  trackingActions.forEach(action => {
    const label = ((p0) => new SfProjectCopyText('/source_7b1204cdc77004c8b8d6027b', `quest tracking action ${p0}`, { p0 }))(String(action.key))
    const successEffects = strings(action.successEffectKeys, sfCopyPath(["",".successEffectKeys"],[sfCopyParameter(label)])).map(effectKey => effects.find(effect => effect.key === effectKey)!)
    const expectedOperation = action.category === 'track' ? 'track-quest' : 'untrack-quest'
    if (action.actorScope !== 'player' || action.targetScope !== 'quest'
      || strings(action.requirementConditionKeys, sfCopyPath(["",".requirements"],[sfCopyParameter(label)])).length
      || strings(action.costEffectKeys, sfCopyPath(["",".costs"],[sfCopyParameter(label)])).length
      || strings(action.failureEffectKeys, sfCopyPath(["",".failures"],[sfCopyParameter(label)])).length
      || successEffects.length !== 1 || successEffects[0].operation !== expectedOperation
      || action.timeCostMinutes !== 0 || action.confirmationPolicy !== 'never'
      || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) fail(((sfDetailP0179)=>new SfProjectCopyText("/source_f31c2ca2f0420ee2b207881c",`${sfDetailP0179}合同无效`,{p0:sfDetailP0179}))(sfCopyParameter(label)))
    const payload = row(successEffects[0].payload, sfCopyPath(["",".payload"],[sfCopyParameter(label)]))
    exact(payload, ['slot'], sfCopyPath(["",".payload"],[sfCopyParameter(label)]))
    enumValue(payload.slot, ['primary', 'pinned'], sfCopyPath(["",".slot"],[sfCopyParameter(label)]))
  })
  effects.filter(effect => effect.operation === 'track-quest' || effect.operation === 'untrack-quest').forEach(effect => {
    const owners = trackingActions.filter(action => strings(action.successEffectKeys, ((sfDetailP0180)=>new SfProjectCopyText("/source_575c6e9a94183184228db492",`tracking action ${sfDetailP0180} effects`,{p0:sfDetailP0180}))(sfCopyParameter(String(action.key)))).includes(String(effect.key)))
    if (owners.length !== 1) fail(((sfDetailP0181)=>new SfProjectCopyText("/source_4ecd2ffc8c5071e3de2fa7b5",`任务追踪Effect必须且只能属于一个追踪Action:${sfDetailP0181}`,{p0:sfDetailP0181}))(sfCopyParameter(String(effect.key))))
  })
  actionRows.filter(action => action.category !== 'track' && action.category !== 'untrack').forEach(action => {
    const referenced = [...strings(action.costEffectKeys, ((sfDetailP0182)=>new SfProjectCopyText("/source_81205abf622782580ddc2524",`action ${sfDetailP0182} costs`,{p0:sfDetailP0182}))(sfCopyParameter(String(action.key)))), ...strings(action.successEffectKeys, ((sfDetailP0183)=>new SfProjectCopyText("/source_ccef780292bf459bc7f43ada",`action ${sfDetailP0183} success`,{p0:sfDetailP0183}))(sfCopyParameter(String(action.key)))), ...strings(action.failureEffectKeys, ((sfDetailP0184)=>new SfProjectCopyText("/source_1cfd966c20fa1600c68d3be7",`action ${sfDetailP0184} failures`,{p0:sfDetailP0184}))(sfCopyParameter(String(action.key))))]
      .map(effectKey => effects.find(effect => effect.key === effectKey)!)
    if (referenced.some(effect => effect.operation === 'track-quest' || effect.operation === 'untrack-quest')) fail(((sfDetailP0185)=>new SfProjectCopyText("/source_b35af0b7b06e4f51aec66331",`任务追踪Effect只能由追踪Action引用:${sfDetailP0185}`,{p0:sfDetailP0185}))(sfCopyParameter(String(action.key))))
  })
  if (modernActionModule) {
    const trackingModes = trackingActions.map(action => {
      const effect = effects.find(candidate => candidate.key === strings(action.successEffectKeys, ((sfDetailP0186)=>new SfProjectCopyText("/source_575c6e9a94183184228db492",`tracking action ${sfDetailP0186} effects`,{p0:sfDetailP0186}))(sfCopyParameter(String(action.key))))[0])!
      return `${String(action.category)}:${String(row(effect.payload, ((sfDetailP0187)=>new SfProjectCopyText("/source_b8614be9a3eb8d85a09a284d",`tracking action ${sfDetailP0187} payload`,{p0:sfDetailP0187}))(sfCopyParameter(String(action.key)))).slot)}`
    })
    requireSameKeys(trackingModes, ['track:primary', 'track:pinned', 'untrack:primary', 'untrack:pinned'], new SfProjectCopyText("/source_56fc60ec0a34c511432c8852",'任务追踪Action能力'))
  }
  if (modernActionModule && !legacyQuestModule) {
    questRows.filter(quest => quest.timePolicy === 'timed').forEach(quest => {
      const questKey = String(quest.key)
      const expirationActions = actionRows.filter(action => {
        if (action.category !== 'quest-action' || action.actorScope !== 'system') return false
        const transitions = strings(action.successEffectKeys, ((sfDetailP0188)=>new SfProjectCopyText("/source_e4d9be731ee167c2deca3ca7",`expiration action ${sfDetailP0188} effects`,{p0:sfDetailP0188}))(sfCopyParameter(String(action.key)))).map(effectKey => effects.find(effect => effect.key === effectKey)!)
          .filter(effect => effect.operation === 'transition-quest')
        if (transitions.length !== 1) return false
        const payload = row(transitions[0].payload, ((sfDetailP0189)=>new SfProjectCopyText("/source_a7b737440c8a812351614204",`expiration action ${sfDetailP0189} payload`,{p0:sfDetailP0189}))(sfCopyParameter(String(action.key))))
        return payload.questKey === questKey && payload.status === 'expired'
      })
      const stageCoverage = expirationActions.map(action => {
        if (strings(action.requirementConditionKeys, ((sfDetailP0190)=>new SfProjectCopyText("/source_51e38bdbaaea7ba7102639b4",`expiration action ${sfDetailP0190} requirements`,{p0:sfDetailP0190}))(sfCopyParameter(String(action.key)))).length
          || strings(action.costEffectKeys, ((sfDetailP0191)=>new SfProjectCopyText("/source_4b6a568cb9fa2563f9412896",`expiration action ${sfDetailP0191} costs`,{p0:sfDetailP0191}))(sfCopyParameter(String(action.key)))).length
          || strings(action.failureEffectKeys, ((sfDetailP0192)=>new SfProjectCopyText("/source_0c867d9a975e26c60d27444a",`expiration action ${sfDetailP0192} failures`,{p0:sfDetailP0192}))(sfCopyParameter(String(action.key)))).length
          || strings(action.successEffectKeys, ((sfDetailP0193)=>new SfProjectCopyText("/source_e4d9be731ee167c2deca3ca7",`expiration action ${sfDetailP0193} effects`,{p0:sfDetailP0193}))(sfCopyParameter(String(action.key)))).length !== 1
          || action.confirmationPolicy !== 'never' || action.repeatPolicy !== 'repeatable'
          || action.cooldownMinutes != null || action.timeCostMinutes !== 0) fail(((sfDetailP0194)=>new SfProjectCopyText("/source_e5be3ce6949dbfc65d4f37a9",`限时任务过期Action合同无效:${sfDetailP0194}`,{p0:sfDetailP0194}))(sfCopyParameter(String(action.key))))
        const effect = effects.find(candidate => candidate.key === strings(action.successEffectKeys, ((sfDetailP0195)=>new SfProjectCopyText("/source_e4d9be731ee167c2deca3ca7",`expiration action ${sfDetailP0195} effects`,{p0:sfDetailP0195}))(sfCopyParameter(String(action.key))))[0])!
        return String(row(effect.payload, ((sfDetailP0196)=>new SfProjectCopyText("/source_a7b737440c8a812351614204",`expiration action ${sfDetailP0196} payload`,{p0:sfDetailP0196}))(sfCopyParameter(String(action.key)))).stageKey ?? '__unstarted__')
      })
      requireSameKeys(stageCoverage, ['__unstarted__', ...strings(quest.stageKeys, ((sfDetailP0198)=>new SfProjectCopyText("/source_49373c0c76a4bccf732a4f28",`quest ${sfDetailP0198} stageKeys`,{p0:sfDetailP0198}))(sfCopyParameter(questKey)))], ((sfDetailP0197)=>new SfProjectCopyText("/source_6341e778853ad3ff39392f66",`限时任务${sfDetailP0197}过期Stage覆盖`,{p0:sfDetailP0197}))(sfCopyParameter(questKey)))
    })
  }
  if (governedQuestLifecycleActionModule && !legacyQuestModule) {
    const transitionPayloads = (action: Row) => strings(action.successEffectKeys, ((sfDetailP0199)=>new SfProjectCopyText("/source_06909b8bde3dfab1e428472b",`lifecycle action ${sfDetailP0199} effects`,{p0:sfDetailP0199}))(sfCopyParameter(String(action.key))))
      .map(effectKey => effects.find(effect => effect.key === effectKey)!)
      .filter(effect => effect.operation === 'transition-quest')
      .map(effect => row(effect.payload, ((sfDetailP0200)=>new SfProjectCopyText("/source_828b6bd8812baa324a57678f",`lifecycle action ${sfDetailP0200} payload`,{p0:sfDetailP0200}))(sfCopyParameter(String(action.key)))))
    questRows.filter(quest => quest.lifecyclePolicy !== 'protected-wait').forEach(quest => {
      const questKey = String(quest.key)
      const stageCoverage = actionRows.filter(action => action.category === 'abandon-quest')
        .flatMap(action => transitionPayloads(action))
        .filter(payload => payload.questKey === questKey && payload.status === 'abandoned')
        .map(payload => String(payload.stageKey ?? '__unstarted__'))
      requireSameKeys(stageCoverage, ['__unstarted__', ...strings(quest.stageKeys, ((sfDetailP0202)=>new SfProjectCopyText("/source_d14b597e28b71350b73e1c71",`quest ${sfDetailP0202} abandon stages`,{p0:sfDetailP0202}))(sfCopyParameter(questKey)))], ((sfDetailP0201)=>new SfProjectCopyText("/source_4a99462733bb5768ceef50fd",`可放弃任务${sfDetailP0201} Stage覆盖`,{p0:sfDetailP0201}))(sfCopyParameter(questKey)))
    })
    const restartableQuests = questRows.filter(quest => quest.type === 'ordinary'
      && quest.lifecyclePolicy === 'abandon-restart' && quest.timePolicy === 'waits'
      && quest.instantiationPolicy === 'session-start')
    const restartActions = actionRows.filter(action => action.category === 'restart-quest')
    requireSameKeys(
      restartActions.map(action => String(action.key)),
      restartableQuests.map(quest => `action.restart.${String(quest.key)}`),
      new SfProjectCopyText("/source_013ec827c7150cf121a340a9",'可重接普通任务Action覆盖'),
    )
    restartableQuests.forEach(quest => {
      const actionKey = `action.restart.${String(quest.key)}`
      const action = restartActions.find(candidate => candidate.key === actionKey)!
      const offerScene = scenes.find(scene => scene.sourceKind === 'quest-offer' && scene.questKey === quest.key)
        ?? fail(((sfDetailP0203)=>new SfProjectCopyText("/source_b01fda75be25ee2e24a22a40",`可重接任务缺少原发布场景:${sfDetailP0203}`,{p0:sfDetailP0203}))(sfCopyParameter(String(quest.key))))
      if (!strings(offerScene.actionKeys, ((sfDetailP0204)=>new SfProjectCopyText("/source_277aa907f80f55e83c6bc5c8",`restart scene ${sfDetailP0204} actions`,{p0:sfDetailP0204}))(sfCopyParameter(String(offerScene.key)))).includes(actionKey)) {
        fail(((sfDetailP0205)=>new SfProjectCopyText("/source_e9de654509ab4915ca8fc799",`重接Action必须精确绑定原发布场景与地点:${sfDetailP0205}`,{p0:sfDetailP0205}))(sfCopyParameter(String(quest.key))))
      }
      requireSameKeys(strings(action.locationKeys, ((sfDetailP0207)=>new SfProjectCopyText("/source_9892c0f7162ae124cdf7a4ee",`restart action ${sfDetailP0207} locations`,{p0:sfDetailP0207}))(sfCopyParameter(actionKey))), [String(offerScene.locationKey)], ((sfDetailP0206)=>new SfProjectCopyText("/source_e1d3c487c17067b80306bbc1",`重接Action ${sfDetailP0206} 原发布地点`,{p0:sfDetailP0206}))(sfCopyParameter(actionKey)))
    })
  }
  if (protectedStoryRevealActionModule && !legacyQuestModule) {
    const protectedQuests = questRows.filter(quest => (
      (quest.type === 'mainline' || quest.type === 'significant')
      && quest.lifecyclePolicy === 'protected-wait'
      && quest.timePolicy === 'waits'
      && quest.instantiationPolicy === 'session-start'
    ))
    const stageForQuest = (quest: Row): Row => {
      const matches = narrativeStages.filter(stage => (
        stage.storylineKey === quest.storylineKey
        && strings(stage.questKeys, ((sfDetailP0208)=>new SfProjectCopyText("/source_dcf09121b7185a650ee08e89",`narrative stage ${sfDetailP0208} questKeys`,{p0:sfDetailP0208}))(sfCopyParameter(String(stage.key)))).includes(String(quest.key))
      ))
      if (matches.length !== 1) fail(((sfDetailP0209)=>new SfProjectCopyText("/source_cb992a2beaa0471cd3ad2f41",`Action v18受保护任务必须唯一绑定叙事Stage:${sfDetailP0209}`,{p0:sfDetailP0209}))(sfCopyParameter(String(quest.key))))
      return matches[0]!
    }
    const orderedStoryQuests = (storylineKey: string) => protectedQuests
      .filter(quest => quest.storylineKey === storylineKey)
      .sort((left, right) => Number(stageForQuest(left).order) - Number(stageForQuest(right).order)
        || String(left.key).localeCompare(String(right.key)))
    const mainlineKey = String(mainline.key)
    const mainlineQuests = orderedStoryQuests(mainlineKey)
    if (!mainlineQuests.length || mainlineQuests[0]!.initialStatus !== 'revealed'
      || strings(mainlineQuests[0]!.prerequisiteConditionKeys, ((sfDetailP0210)=>new SfProjectCopyText("/source_48290fba26a87383f775563a",`quest ${sfDetailP0210} prerequisites`,{p0:sfDetailP0210}))(sfCopyParameter(String(mainlineQuests[0]!.key)))).length
      || mainlineQuests.slice(1).some(quest => quest.initialStatus !== 'locked')
      || protectedQuests.filter(quest => quest.type === 'mainline').some(quest => quest.storylineKey !== mainlineKey)
      || protectedQuests.filter(quest => quest.type === 'significant').some(quest => quest.initialStatus !== 'locked')) {
      fail(new SfProjectCopyText("/source_ce90b1c1ce8ae0d06faea704",'Action v18受保护故事初始状态或主线顺序无效'))
    }
    const expectedRevealQuests = protectedQuests.filter(quest => quest.initialStatus === 'locked')
    const transitionRowsFor = (action: Row) => strings(action.successEffectKeys, ((sfDetailP0211)=>new SfProjectCopyText("/source_29a6a86e611d653f725ce6b1",`reveal action ${sfDetailP0211} effects`,{p0:sfDetailP0211}))(sfCopyParameter(String(action.key))))
      .map(effectKey => effects.find(effect => effect.key === effectKey)!)
      .filter(effect => effect.operation === 'transition-quest')
    const revealTransitionActions = actionRows.filter(action => {
      if (action.category !== 'quest-action' || action.actorScope !== 'system') return false
      return transitionRowsFor(action).some(effect => {
        const payload = row(effect.payload, ((sfDetailP0212)=>new SfProjectCopyText("/source_47c26954c4d3cbcaed3aa991",`reveal transition ${sfDetailP0212} payload`,{p0:sfDetailP0212}))(sfCopyParameter(String(effect.key))))
        return payload.status === 'available' || payload.status === 'revealed'
      })
    })
    requireSameKeys(
      revealTransitionActions.map(action => String(action.key)),
      expectedRevealQuests.map(quest => `action.reveal.${String(quest.key)}`),
      new SfProjectCopyText("/source_6eadfb50d8e63f45a2c05749",'Action v18受保护故事揭示Action覆盖'),
    )
    expectedRevealQuests.forEach(quest => {
      const questKey = String(quest.key)
      const actionKey = `action.reveal.${questKey}`
      const action = revealTransitionActions.find(candidate => candidate.key === actionKey)
        ?? fail(((sfDetailP0213)=>new SfProjectCopyText("/source_37191b1555144a4ce4aa19e0",`Action v18缺少受保护故事揭示Action:${sfDetailP0213}`,{p0:sfDetailP0213}))(sfCopyParameter(questKey)))
      const prerequisiteKeys = strings(quest.prerequisiteConditionKeys, ((sfDetailP0214)=>new SfProjectCopyText("/source_48290fba26a87383f775563a",`quest ${sfDetailP0214} prerequisites`,{p0:sfDetailP0214}))(sfCopyParameter(questKey)))
      const condition = prerequisiteKeys.length === 1
        ? conditions.find(candidate => candidate.key === prerequisiteKeys[0])
        : null
      const expression = condition ? row(condition.expression, ((sfDetailP0215)=>new SfProjectCopyText("/source_09c66a1bb2bd239f0e2121f2",`quest ${sfDetailP0215} unlock expression`,{p0:sfDetailP0215}))(sfCopyParameter(questKey))) : null
      if (prerequisiteKeys[0] !== `condition.unlock.${questKey}`
        || !expression || expression.op !== 'quest-status'
        || canonicalProductProductionJsonV2(expression.statuses) !== canonicalProductProductionJsonV2(['completed'])) {
        fail(((sfDetailP0216)=>new SfProjectCopyText("/source_25bf48c39d51570066557f2b",`Action v18受保护任务必须由唯一已完成任务解锁:${sfDetailP0216}`,{p0:sfDetailP0216}))(sfCopyParameter(questKey)))
      }
      const sourceQuestKey = String(expression.questKey)
      const storyQuests = orderedStoryQuests(String(quest.storylineKey))
      const index = storyQuests.findIndex(candidate => candidate.key === quest.key)
      const expectedPrevious = index > 0 ? String(storyQuests[index - 1]!.key) : null
      if (quest.type === 'mainline') {
        if (!expectedPrevious || sourceQuestKey !== expectedPrevious) {
          fail(((sfDetailP0217)=>new SfProjectCopyText("/source_a0395d794f81515cf89f9fc2",`Action v18后续主线必须由紧邻前序主线解锁:${sfDetailP0217}`,{p0:sfDetailP0217}))(sfCopyParameter(questKey)))
        }
      } else if (expectedPrevious ? sourceQuestKey !== expectedPrevious : !mainlineQuests.some(candidate => candidate.key === sourceQuestKey)) {
        fail(((sfDetailP0218)=>new SfProjectCopyText("/source_7e932de216443e1c008e5377",`Action v18重要故事必须由同线前序或主线窗口解锁:${sfDetailP0218}`,{p0:sfDetailP0218}))(sfCopyParameter(questKey)))
      }
      const expectedEffectKeys = [`effect.unlock.${questKey}`, `effect.reveal.${questKey}`]
      const transitionEffects = transitionRowsFor(action)
      const normalizedTransitions = transitionEffects.map(effect => ({
        key: String(effect.key),
        operation: String(effect.operation),
        payload: row(effect.payload, ((sfDetailP0219)=>new SfProjectCopyText("/source_8fda230a009ce05b55d7f948",`reveal effect ${sfDetailP0219} payload`,{p0:sfDetailP0219}))(sfCopyParameter(String(effect.key)))),
      }))
      if (action.targetScope !== 'quest'
        || strings(action.locationKeys, sfCopyPath(["",".locationKeys"],[sfCopyParameter(actionKey)])).length
        || canonicalProductProductionJsonV2(strings(action.requirementConditionKeys, sfCopyPath(["",".requirements"],[sfCopyParameter(actionKey)])))
          !== canonicalProductProductionJsonV2(prerequisiteKeys)
        || strings(action.costEffectKeys, sfCopyPath(["",".costs"],[sfCopyParameter(actionKey)])).length
        || strings(action.failureEffectKeys, sfCopyPath(["",".failures"],[sfCopyParameter(actionKey)])).length
        || canonicalProductProductionJsonV2(strings(action.successEffectKeys, sfCopyPath(["",".success"],[sfCopyParameter(actionKey)])))
          !== canonicalProductProductionJsonV2(expectedEffectKeys)
        || action.timeCostMinutes !== 0 || action.confirmationPolicy !== 'never'
        || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null
        || canonicalProductProductionJsonV2(normalizedTransitions) !== canonicalProductProductionJsonV2([
          { key: expectedEffectKeys[0], operation: 'transition-quest', payload: { questKey, status: 'available', stageKey: null } },
          { key: expectedEffectKeys[1], operation: 'transition-quest', payload: { questKey, status: 'revealed', stageKey: null } },
        ])) {
        fail(((sfDetailP0220)=>new SfProjectCopyText("/source_7eaabca00b429ee94e6995e5",`Action v18受保护故事揭示合同无效:${sfDetailP0220}`,{p0:sfDetailP0220}))(sfCopyParameter(questKey)))
      }
    })
  }

  const progression = versioned(packageValue, 'progression', [1, 2])
  const structuredProgressionModule = progression.version === 2
  exact(progression, ['version', 'rules', 'levels', 'skills', 'statuses'], 'progression')
  const progressionRules = row(progression.rules, 'progression.rules'); exact(progressionRules, ['maximumLevel', 'automaticAttributeGrowth', 'levelUp', 'attributes', 'formulas'], 'progression.rules'); const maximumLevel = int(progressionRules.maximumLevel, 'progression.rules.maximumLevel', 1, 20); if (maximumLevel !== 20) fail(new SfProjectCopyText("/source_cb28574ee4eab6a9a55ebd0f",'首版maximumLevel必须为20')); if (progressionRules.automaticAttributeGrowth !== true) fail(new SfProjectCopyText("/source_dc69145099d96f3758d22cab",'首版必须自动属性成长'))
  const levelUp = row(progressionRules.levelUp, 'progression.rules.levelUp'); exact(levelUp, ['resourcePolicy', 'maximumLevelExperiencePolicy'], 'progression.rules.levelUp'); if (levelUp.resourcePolicy !== 'increase-by-cap-delta' || levelUp.maximumLevelExperiencePolicy !== 'cap-at-threshold') fail(new SfProjectCopyText("/source_d5616ed9e2f001f8d21098e6",'progression.rules.levelUp不符合首版冻结策略'))
  const attributeLabels = row(progressionRules.attributes, 'progression.rules.attributes'); exact(attributeLabels, ['power', 'vitality', 'agility'], 'progression.rules.attributes'); ['power', 'vitality', 'agility'].forEach(field => { const entry = row(attributeLabels[field], `progression.rules.attributes.${field}`); exact(entry, ['label'], `progression.rules.attributes.${field}`); text(entry.label, `progression.rules.attributes.${field}.label`, 100) })
  const formulas = row(progressionRules.formulas, 'progression.rules.formulas'); const formulaKeys = ['baseHealth', 'healthPerVitality', 'healthPerLevel', 'attackPerPower', 'defensePerVitality', 'baseCriticalChance', 'criticalChancePerAgility', 'criticalChanceCap', 'initiativePerAgility', 'baseSkillResource', 'skillResourcePerLevel']; exact(formulas, formulaKeys, 'progression.rules.formulas'); formulaKeys.forEach(field => numberValue(formulas[field], `progression.rules.formulas.${field}`, 0, 1_000_000))
  const baseCriticalChance = numberValue(formulas.baseCriticalChance, 'progression.rules.formulas.baseCriticalChance', 0, 1)
  numberValue(formulas.criticalChancePerAgility, 'progression.rules.formulas.criticalChancePerAgility', 0, 1)
  const criticalChanceCap = numberValue(formulas.criticalChanceCap, 'progression.rules.formulas.criticalChanceCap', 0, 1)
  if (baseCriticalChance > criticalChanceCap) fail(new SfProjectCopyText("/source_adbe7594e2fd8d3312b8cfd7",'baseCriticalChance不能大于criticalChanceCap'))
  const levels = catalog(progression.levels, 'progression.levels', ['level', 'cumulativeExperience', 'attributeGrowth', 'unlockedSkillKeys'])
  const rawSkills = catalog(progression.skills, 'progression.skills', structuredProgressionModule
    ? ['key', 'title', 'description', 'tags', 'mechanic', 'target', 'scalingAttribute', 'unlockSources', 'useConditionKeys', 'priority', 'resourceCost', 'cooldownTurns', 'effectKeys']
    : ['key', 'title', 'description', 'tags', 'activation', 'kind', 'target', 'scalingAttribute', 'unlockSources', 'useConditionKeys', 'priority', 'resourceCost', 'cooldownTurns', 'effectKeys'])
  const statuses = catalog(progression.statuses, 'progression.statuses', structuredProgressionModule
    ? ['key', 'title', 'description', 'polarity', 'duration', 'reapplyPolicy', 'maxStacks', 'modifiers']
    : ['key', 'title', 'description', 'polarity'])
  const skills = rawSkills.map((item, index) => {
    if (!structuredProgressionModule) return item
    const mechanic = row(item.mechanic, `progression.skills[${index}].mechanic`)
    const mechanicKind = enumValue(mechanic.kind, ['attack', 'recovery', 'resource', 'status', 'passive-static'], `progression.skills[${index}].mechanic.kind`)
    if (mechanicKind === 'attack') exact(mechanic, ['kind'], `progression.skills[${index}].mechanic`)
    if (mechanicKind === 'recovery' || mechanicKind === 'resource') {
      exact(mechanic, ['kind', 'baseAmount', 'scalingNumerator', 'scalingDenominator'], `progression.skills[${index}].mechanic`)
      int(mechanic.baseAmount, `progression.skills[${index}].mechanic.baseAmount`, 0, 1_000_000_000)
      int(mechanic.scalingNumerator, `progression.skills[${index}].mechanic.scalingNumerator`, 0, 100)
      int(mechanic.scalingDenominator, `progression.skills[${index}].mechanic.scalingDenominator`, 1, 100)
    }
    if (mechanicKind === 'status') {
      exact(mechanic, ['kind', 'statusKey'], `progression.skills[${index}].mechanic`)
      key(mechanic.statusKey, `progression.skills[${index}].mechanic.statusKey`)
    }
    if (mechanicKind === 'passive-static') {
      exact(mechanic, ['kind', 'modifiers'], `progression.skills[${index}].mechanic`)
      if (!combatModifiers(mechanic.modifiers, `progression.skills[${index}].mechanic.modifiers`).length) {
        fail(((sfDetailP0221)=>new SfProjectCopyText("/source_d07171ce8967c6360f0e9a6a",`progression.skills[${sfDetailP0221}]被动技能必须至少提供一个静态修正`,{p0:sfDetailP0221}))(sfCopyParameter(index)))
      }
    }
    return {
      ...structuredClone(item),
      mechanic: structuredClone(mechanic),
      activation: mechanicKind === 'passive-static' ? 'passive' : 'active',
      kind: mechanicKind === 'passive-static' ? 'status' : mechanicKind,
    }
  })
  const skillKeys = keysOf(skills, 'progression.skills'); const statusKeys = keysOf(statuses, 'progression.statuses')
  if (levels.length !== maximumLevel) fail(new SfProjectCopyText("/source_aa1c83392cb877653a2990e6",'progression.levels必须覆盖1到maximumLevel'))
  let previousExperience = -1
  levels.forEach((item, index) => { if (int(item.level, `progression.levels[${index}].level`, 1, maximumLevel) !== index + 1) fail(new SfProjectCopyText("/source_1969cb53e49a3e7b06c7d089",'progression.levels必须连续有序')); const experience = int(item.cumulativeExperience, `progression.levels[${index}].cumulativeExperience`, 0, 1_000_000_000); if (experience <= previousExperience && index > 0) fail(new SfProjectCopyText("/source_5e589f3684e5177479f6c3a8",'累计经验必须递增')); previousExperience = experience; const growth = row(item.attributeGrowth, `progression.levels[${index}].attributeGrowth`); exact(growth, ['power', 'vitality', 'agility'], `progression.levels[${index}].attributeGrowth`); ['power', 'vitality', 'agility'].forEach(field => int(growth[field], `progression.levels[${index}].attributeGrowth.${field}`, 0, 10_000)); strings(item.unlockedSkillKeys, `progression.levels[${index}].unlockedSkillKeys`) })
  if (Number(levels[0].cumulativeExperience) !== 0 || canonicalProductProductionJsonV2(levels[0].attributeGrowth) !== canonicalProductProductionJsonV2({ power: 0, vitality: 0, agility: 0 })) fail(new SfProjectCopyText("/source_c9120411ccded380c6b974cc",'1级必须从0经验和零成长增量开始'))
  skills.forEach((item, index) => {
    text(item.title, `progression.skills[${index}].title`, 2_000); text(item.description, `progression.skills[${index}].description`); strings(item.tags, `progression.skills[${index}].tags`, 'text')
    const activation = enumValue(item.activation, ['active', 'passive'], `progression.skills[${index}].activation`)
    const kind = enumValue(item.kind, ['attack', 'status', 'resource', 'recovery'], `progression.skills[${index}].kind`)
    const target = enumValue(item.target, ['self', 'single-enemy', 'all-enemies'], `progression.skills[${index}].target`)
    if (activation === 'active' && kind === 'attack' && target === 'self') fail(((sfDetailP0222)=>new SfProjectCopyText("/source_afc77aa5b6e74879326e31f9",`progression.skills[${sfDetailP0222}]主动攻击技能不能以自身为目标`,{p0:sfDetailP0222}))(sfCopyParameter(index)))
    if (item.scalingAttribute != null) enumValue(item.scalingAttribute, ['power', 'vitality', 'agility'], `progression.skills[${index}].scalingAttribute`)
    if (scaledCombatActionModule && activation === 'active' && kind === 'attack' && item.scalingAttribute == null) {
      fail(((sfDetailP0223)=>new SfProjectCopyText("/source_46f161b7cf69baf92971a7b3",`progression.skills[${sfDetailP0223}] Action v17主动攻击技能必须声明scalingAttribute`,{p0:sfDetailP0223}))(sfCopyParameter(index)))
    }
    if (structuredProgressionModule) {
      const mechanic = row(item.mechanic, `progression.skills[${index}].mechanic`)
      const mechanicKind = String(mechanic.kind)
      const numericMechanic = ['attack', 'recovery', 'resource'].includes(mechanicKind)
      if (numericMechanic !== (item.scalingAttribute != null)) fail(((sfDetailP0224)=>new SfProjectCopyText("/source_5ce18bc35ed9ab7da15e52e1",`progression.skills[${sfDetailP0224}]数值机制必须且只能声明scalingAttribute`,{p0:sfDetailP0224}))(sfCopyParameter(index)))
      if (mechanicKind === 'attack' && target === 'self') fail(((sfDetailP0225)=>new SfProjectCopyText("/source_7032efcb9915726fbf22fc3c",`progression.skills[${sfDetailP0225}]攻击机制不能以自身为目标`,{p0:sfDetailP0225}))(sfCopyParameter(index)))
      if ((mechanicKind === 'recovery' || mechanicKind === 'resource' || mechanicKind === 'passive-static') && target !== 'self') {
        fail(((sfDetailP0226)=>new SfProjectCopyText("/source_c8907608068f9c75784272d5",`progression.skills[${sfDetailP0226}]恢复、资源与被动机制只能以自身为目标`,{p0:sfDetailP0226}))(sfCopyParameter(index)))
      }
      if (strings(item.effectKeys, `progression.skills[${index}].effectKeys`).length) {
        fail(((sfDetailP0227)=>new SfProjectCopyText("/source_a2d55bcd630a2774853487a0",`progression.skills[${sfDetailP0227}] v2机制不能再通过effectKeys重复声明结果`,{p0:sfDetailP0227}))(sfCopyParameter(index)))
      }
      if (mechanicKind === 'status') requireRef(key(mechanic.statusKey, `progression.skills[${index}].mechanic.statusKey`), statusKeys, new SfProjectCopyText("/source_7afe8885ca04d4b714692df4",'status mechanic'))
    }
    const unlockSources = array(item.unlockSources, `progression.skills[${index}].unlockSources`, 100)
    if (!unlockSources.length) fail(((sfDetailP0228)=>new SfProjectCopyText("/source_d6682c4f5b9e9d6d3304099b",`progression.skills[${sfDetailP0228}]至少需要一个获得来源`,{p0:sfDetailP0228}))(sfCopyParameter(index)))
    const sourceFingerprints = unlockSources.map((source, sourceIndex) => {
      const parsed = row(source, `progression.skills[${index}].unlockSources[${sourceIndex}]`); exact(parsed, ['kind', 'level', 'questKey'], `progression.skills[${index}].unlockSources[${sourceIndex}]`)
      const kind = enumValue(parsed.kind, ['initial', 'level', 'quest'], `progression.skills[${index}].unlockSources[${sourceIndex}].kind`)
      const level = parsed.level == null ? null : int(parsed.level, `progression.skills[${index}].unlockSources[${sourceIndex}].level`, 2, maximumLevel)
      const questKey = nullableKey(parsed.questKey, `progression.skills[${index}].unlockSources[${sourceIndex}].questKey`)
      if ((kind === 'level') !== (level != null) || (kind === 'quest') !== (questKey != null)) fail(((sfDetailP0229,sfDetailP110)=>new SfProjectCopyText("/source_ff874e4cfe55502b2ef941dc",`progression.skills[${sfDetailP0229}].unlockSources[${sfDetailP110}]字段与kind不一致`,{p0:sfDetailP0229,p1:sfDetailP110}))(sfCopyParameter(index),sfCopyParameter(sourceIndex)))
      return `${kind}:${level ?? questKey ?? 'initial'}`
    })
    if (new Set(sourceFingerprints).size !== sourceFingerprints.length) fail(((sfDetailP0230)=>new SfProjectCopyText("/source_d61b3e094bf2b17af3602f17",`progression.skills[${sfDetailP0230}].unlockSources不能重复`,{p0:sfDetailP0230}))(sfCopyParameter(index)))
    requireRefs(strings(item.useConditionKeys, `progression.skills[${index}].useConditionKeys`), conditionKeys, new SfProjectCopyText("/source_3dddf301259fb31a1aa2a032",'skill use condition'))
    int(item.priority, `progression.skills[${index}].priority`, 0, 10_000)
    const resourceCost = int(item.resourceCost, `progression.skills[${index}].resourceCost`, 0, 1_000_000); const cooldownTurns = int(item.cooldownTurns, `progression.skills[${index}].cooldownTurns`, 0, 10_000)
    requireRefs(strings(item.effectKeys, `progression.skills[${index}].effectKeys`), effectKeys, new SfProjectCopyText("/source_00bc547c50f2b477a3fab288",'skill effect'))
    if (activation === 'passive' && (target !== 'self' || resourceCost !== 0 || cooldownTurns !== 0)) fail(((sfDetailP0231)=>new SfProjectCopyText("/source_c6a989a67b747245767229ca",`progression.skills[${sfDetailP0231}]被动技能不能主动选择或消耗资源`,{p0:sfDetailP0231}))(sfCopyParameter(index)))
  })
  statuses.forEach((item, index) => {
    text(item.title, `progression.statuses[${index}].title`, 2_000); text(item.description, `progression.statuses[${index}].description`); enumValue(item.polarity, ['beneficial', 'harmful', 'neutral'], `progression.statuses[${index}].polarity`)
    if (!structuredProgressionModule) return
    const duration = row(item.duration, `progression.statuses[${index}].duration`)
    const clock = enumValue(duration.clock, ['target-turns', 'combat'], `progression.statuses[${index}].duration.clock`)
    exact(duration, clock === 'target-turns' ? ['clock', 'turns'] : ['clock'], `progression.statuses[${index}].duration`)
    if (clock === 'target-turns') int(duration.turns, `progression.statuses[${index}].duration.turns`, 1, 10_000)
    const reapplyPolicy = enumValue(item.reapplyPolicy, ['reject', 'refresh', 'stack'], `progression.statuses[${index}].reapplyPolicy`)
    const maxStacks = int(item.maxStacks, `progression.statuses[${index}].maxStacks`, 1, 100)
    if ((reapplyPolicy === 'stack') !== (maxStacks > 1)) fail(((sfDetailP0232)=>new SfProjectCopyText("/source_0f0b6d41bd743d4567ce882f",`progression.statuses[${sfDetailP0232}]只有stack策略可以声明多层`,{p0:sfDetailP0232}))(sfCopyParameter(index)))
    combatModifiers(item.modifiers, `progression.statuses[${index}].modifiers`)
  })
  levels.forEach((item, index) => requireRefs(strings(item.unlockedSkillKeys, `progression.levels[${index}].unlockedSkillKeys`), skillKeys, new SfProjectCopyText("/source_6fc334ae306552969163f6ff",'level unlocked skill')))
  requireRefs(strings(build.learnedSkillKeys, 'actors.player.build.learnedSkillKeys'), skillKeys, new SfProjectCopyText("/source_685608872b7352e85b2f7ac2",'player skill')); if (Number(build.initialLevel) > maximumLevel) fail(new SfProjectCopyText("/source_ff2e8921ad4fc1b2e272dbe2",'player initialLevel超过maximumLevel'))
  const skillSources = new Map(skills.map((skill, skillIndex) => [String(skill.key), array(skill.unlockSources, `progression.skills[${skillIndex}].unlockSources`).map(source => row(source, new SfProjectCopyText("/source_cb1e79fd9e12550919062a25",'skill unlock source')))]))
  const initialLevel = Number(build.initialLevel)
  const expectedInitialSkillKeys = skills.filter(skill => (skillSources.get(String(skill.key)) ?? []).some(source => source.kind === 'initial' || (source.kind === 'level' && Number(source.level) <= initialLevel))).map(skill => String(skill.key))
  requireSameKeys(strings(build.learnedSkillKeys, 'actors.player.build.learnedSkillKeys'), expectedInitialSkillKeys, new SfProjectCopyText("/source_2f6ce702794e6eaa5c414720",'initial player skills'))
  requireSameKeys(strings(levels[0].unlockedSkillKeys, 'progression.levels[0].unlockedSkillKeys'), skills.filter(skill => skillSources.get(String(skill.key))?.some(source => source.kind === 'initial')).map(skill => String(skill.key)), new SfProjectCopyText("/source_6327b19a27fa4e5a54f40b2c",'level 1 initial skills'))
  for (let level = 2; level <= maximumLevel; level += 1) {
    for (const skillKey of strings(levels[level - 1].unlockedSkillKeys, `progression.levels[${level - 1}].unlockedSkillKeys`)) {
      if (!skillSources.get(skillKey)?.some(source => source.kind === 'level' && source.level === level)) fail(((sfDetailP0233,sfDetailP111)=>new SfProjectCopyText("/source_46f6a31f88d3ef1569590263",`技能${sfDetailP0233}缺少level:${sfDetailP111}获得来源`,{p0:sfDetailP0233,p1:sfDetailP111}))(sfCopyParameter(skillKey),sfCopyParameter(level)))
    }
  }
  skills.forEach(skill => {
    const sourceRows = skillSources.get(String(skill.key)) ?? []
    sourceRows.filter(source => source.kind === 'level').forEach(source => {
      const level = Number(source.level)
      if (!strings(levels[level - 1].unlockedSkillKeys, `progression.levels[${level - 1}].unlockedSkillKeys`).includes(String(skill.key))) fail(((sfDetailP0234)=>new SfProjectCopyText("/source_00eea23a0607fe427b9bbec6",`技能${sfDetailP0234}的level来源没有进入等级曲线`,{p0:sfDetailP0234}))(sfCopyParameter(String(skill.key))))
    })
    sourceRows.filter(source => source.kind === 'quest').forEach(source => {
      const questKey = key(source.questKey, ((sfDetailP0235)=>new SfProjectCopyText("/source_5445b3f1a8960b17bfe351e5",`skill ${sfDetailP0235} quest source`,{p0:sfDetailP0235}))(sfCopyParameter(String(skill.key)))); requireRef(questKey, questKeys, new SfProjectCopyText("/source_a8b70348821122b993de6723",'skill quest source'))
      const quest = questRows.find(candidate => candidate.key === questKey)!
      const rewarded = strings(quest.rewardEffectKeys, ((sfDetailP0236)=>new SfProjectCopyText("/source_8357fb7d3604f8568e392175",`quest ${sfDetailP0236} reward effects`,{p0:sfDetailP0236}))(sfCopyParameter(questKey))).some(effectKey => {
        const effect = effects.find(candidate => candidate.key === effectKey)
        return effect?.operation === 'learn-skill' && row(effect.payload, `effect ${effectKey}.payload`).skillKey === skill.key
      })
      if (!rewarded) fail(((sfDetailP0237,sfDetailP112)=>new SfProjectCopyText("/source_12f8ce51fd1cef58acb40de6",`技能${sfDetailP0237}的任务来源${sfDetailP112}没有对应学习Effect奖励`,{p0:sfDetailP0237,p1:sfDetailP112}))(sfCopyParameter(String(skill.key)),sfCopyParameter(questKey)))
    })
  })
  actionRows.forEach((action, index) => {
    const category = String(action.category)
    const costEffectKeys = strings(action.costEffectKeys, `actions.actions[${index}].costEffectKeys`)
    const successEffectKeys = strings(action.successEffectKeys, `actions.actions[${index}].successEffectKeys`)
    const failureEffectKeys = strings(action.failureEffectKeys, `actions.actions[${index}].failureEffectKeys`)
    const successEffects = successEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
    if (category === 'respawn') {
      if (action.targetScope !== 'none' || costEffectKeys.length || failureEffectKeys.length || successEffects.length !== 1
        || successEffects[0].operation !== 'respawn' || action.timeCostMinutes !== 0 || action.confirmationPolicy !== 'never'
        || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) fail(((sfDetailP0238)=>new SfProjectCopyText("/source_befe31a5f3333aa1b57f3ca5",`actions.actions[${sfDetailP0238}] 复活Action不符合无代价契约`,{p0:sfDetailP0238}))(sfCopyParameter(index)))
    }
    if (category === 'rest') {
      const restEffects = successEffects.filter(effect => effect.operation === 'rest')
      const timeEffects = successEffects.filter(effect => effect.operation === 'advance-time')
      if (action.targetScope !== 'none' || costEffectKeys.length || failureEffectKeys.length || restEffects.length !== 1
        || timeEffects.length !== 1 || successEffects.length !== 2 || action.confirmationPolicy !== 'never'
        || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null || Number(action.timeCostMinutes) < 1
        || row(timeEffects[0].payload, ((sfDetailP0239)=>new SfProjectCopyText("/source_28c0e7e608c83f443a074cf6",`actions.actions[${sfDetailP0239}] rest time payload`,{p0:sfDetailP0239}))(sfCopyParameter(index))).minutes !== action.timeCostMinutes) fail(((sfDetailP0240)=>new SfProjectCopyText("/source_d576e274d79cda0c66ae5888",`actions.actions[${sfDetailP0240}] 休息Action不符合恢复与时间契约`,{p0:sfDetailP0240}))(sfCopyParameter(index)))
    }
  })

  const items = versioned(packageValue, 'items')
  exact(items, ['version', 'equipmentSlots', 'items', 'rewardContracts', 'dropTables'], 'items')
  const slots = catalog(items.equipmentSlots, 'items.equipmentSlots', ['key', 'label']); const itemRows = catalog(items.items, 'items.items', ['key', 'title', 'description', 'tags', 'kind', 'stackPolicy', 'maximumStack', 'unique', 'consumable', 'critical', 'droppable', 'sellable', 'baseValue', 'useActionKey', 'equipActionKey', 'unequipActionKey', 'equipConditionKeys', 'equipmentSlotKey', 'statModifiers', 'effectKeys', 'sourceRefs', 'presentationRefs']); const rewardContracts = catalog(items.rewardContracts, 'items.rewardContracts', ['key', 'title', 'sourceKind', 'claimPolicy', 'expectedMinutes', 'budgetClass', 'conditionKeys', 'effectKeys', 'dropTableKeys']); const dropTables = catalog(items.dropTables, 'items.dropTables', ['key', 'algorithm', 'rolls', 'conditionKeys', 'entries'])
  const slotKeys = keysOf(slots, 'items.equipmentSlots'); if ([...slotKeys].sort().join(',') !== ['accessory', 'armor', 'weapon'].join(',')) fail(new SfProjectCopyText("/source_16bc074ad36df23224ca3473",'首版装备位必须为weapon/armor/accessory'))
  slots.forEach((item, index) => text(item.label, `items.equipmentSlots[${index}].label`, 100)); const itemKeys = keysOf(itemRows, 'items.items'); const rewardContractKeys = keysOf(rewardContracts, 'items.rewardContracts'); const dropTableKeys = keysOf(dropTables, 'items.dropTables')
  effects.filter(effect => effect.operation === 'grant-item' && String(effect.key).startsWith('effect.story-outcome.'))
    .forEach(effect => {
      const label = ((p0) => new SfProjectCopyText('/source_6161df7f7dacf1890b9f3121', `story evidence ${p0}`, { p0 }))(String(effect.key))
      const payload = row(effect.payload, sfCopyPath(["",".payload"],[sfCopyParameter(label)]))
      exact(payload, ['itemKey', 'quantity', 'ifAbsent'], sfCopyPath(["",".payload"],[sfCopyParameter(label)]))
      requireRef(key(payload.itemKey, sfCopyPath(["",".itemKey"],[sfCopyParameter(label)])), itemKeys, new SfProjectCopyText("/source_9ef47d7544b96c3f0ea3d844",'story evidence item'))
      int(payload.quantity, sfCopyPath(["",".quantity"],[sfCopyParameter(label)]), 1, 1)
      if (payload.ifAbsent !== true) fail(((sfDetailP0241)=>new SfProjectCopyText("/source_db1143d48f9af5af7de1cb8d",`${sfDetailP0241}必须保留已持有证物，不能重复授予唯一物品`,{p0:sfDetailP0241}))(sfCopyParameter(label)))
      const owners = actionRows.filter(action => ['costEffectKeys', 'successEffectKeys', 'failureEffectKeys']
        .some(field => strings(action[field], `${label}.${field}`).includes(String(effect.key))))
      if (owners.length !== 1 || !questStages.some(stage => stage.completionActionKey === owners[0].key
        && questRows.some(quest => quest.key === stage.questKey && quest.type === 'significant'
          && strings(quest.stageKeys, sfCopyPath(["",".stageKeys"],[sfCopyParameter(label)])).slice(-1)[0] === stage.key))) {
        fail(((sfDetailP0242)=>new SfProjectCopyText("/source_0fa93b9864d7bc5c9163bcf9",`${sfDetailP0242}只能由唯一重要故事最终Stage提交`,{p0:sfDetailP0242}))(sfCopyParameter(label)))
      }
    })
  const modifierFields = ['maximumHealth', 'attack', 'defense', 'criticalChance', 'initiative', 'skillPower', 'skillResource']
  itemRows.forEach((item, index) => {
    text(item.title, `items.items[${index}].title`, 2_000); text(item.description, `items.items[${index}].description`); strings(item.tags, `items.items[${index}].tags`, 'text')
    const kind = enumValue(item.kind, ['equipment', 'consumable', 'material', 'quest', 'misc'], `items.items[${index}].kind`)
    const stackPolicy = enumValue(item.stackPolicy, ['stacked', 'instanced'], `items.items[${index}].stackPolicy`)
    const maximumStack = item.maximumStack == null ? null : int(item.maximumStack, `items.items[${index}].maximumStack`, 1, 1_000_000)
    const unique = bool(item.unique, `items.items[${index}].unique`); const consumable = bool(item.consumable, `items.items[${index}].consumable`); const critical = bool(item.critical, `items.items[${index}].critical`)
    const droppable = bool(item.droppable, `items.items[${index}].droppable`); const sellable = bool(item.sellable, `items.items[${index}].sellable`)
    int(item.baseValue, `items.items[${index}].baseValue`, 0, 1_000_000_000)
    const useActionKey = nullableKey(item.useActionKey, `items.items[${index}].useActionKey`); requireRef(useActionKey, actionKeys, new SfProjectCopyText("/source_ac22634ed5460f13d8e18024",'item use Action'))
    const equipActionKey = nullableKey(item.equipActionKey, `items.items[${index}].equipActionKey`); requireRef(equipActionKey, actionKeys, new SfProjectCopyText("/source_4c988da3a4840022e71f4a69",'item equip Action'))
    const unequipActionKey = nullableKey(item.unequipActionKey, `items.items[${index}].unequipActionKey`); requireRef(unequipActionKey, actionKeys, new SfProjectCopyText("/source_7834e79e3e0a2aaf4e483a95",'item unequip Action'))
    requireRefs(strings(item.equipConditionKeys, `items.items[${index}].equipConditionKeys`), conditionKeys, new SfProjectCopyText("/source_329dee0f9c84b4c2aa55b053",'item equip condition'))
    const slot = nullableKey(item.equipmentSlotKey, `items.items[${index}].equipmentSlotKey`); requireRef(slot, slotKeys, new SfProjectCopyText("/source_1fe6c5a76b1e6e60f3f4fa45",'item slot'))
    if ((stackPolicy === 'stacked') !== (maximumStack != null) || (stackPolicy === 'instanced' && maximumStack != null)) fail(((sfDetailP0243)=>new SfProjectCopyText("/source_539f7c682cd1302ef6758f25",`items.items[${sfDetailP0243}] stackPolicy/maximumStack不一致`,{p0:sfDetailP0243}))(sfCopyParameter(index)))
    if (unique && stackPolicy !== 'instanced') fail(((sfDetailP0244)=>new SfProjectCopyText("/source_73049beb6cc20e7ebb5b94ab",`items.items[${sfDetailP0244}] 唯一物品必须实例化`,{p0:sfDetailP0244}))(sfCopyParameter(index)))
    if ((kind === 'equipment') !== (slot != null) || (kind === 'equipment' && stackPolicy !== 'instanced')) fail(((sfDetailP0245)=>new SfProjectCopyText("/source_b7f8a0b08f5a9da23bfb92ff",`items.items[${sfDetailP0245}] 装备类型/槽位/实例策略不一致`,{p0:sfDetailP0245}))(sfCopyParameter(index)))
    if ((kind === 'equipment') !== (equipActionKey != null && unequipActionKey != null)) fail(((sfDetailP0246)=>new SfProjectCopyText("/source_9ed5a7bd9743756cba634e2b",`items.items[${sfDetailP0246}] 装备Action定义不完整`,{p0:sfDetailP0246}))(sfCopyParameter(index)))
    if (kind !== 'equipment' && strings(item.equipConditionKeys, `items.items[${index}].equipConditionKeys`).length) fail(((sfDetailP0247)=>new SfProjectCopyText("/source_882e32334e1527d4c3075ef9",`items.items[${sfDetailP0247}] 非装备不能声明装备条件`,{p0:sfDetailP0247}))(sfCopyParameter(index)))
    if (kind === 'material' && stackPolicy !== 'stacked') fail(((sfDetailP0248)=>new SfProjectCopyText("/source_ea9ca0223bf01dab94040bad",`items.items[${sfDetailP0248}] 材料必须可堆叠`,{p0:sfDetailP0248}))(sfCopyParameter(index)))
    if (critical && (!unique || consumable || kind !== 'quest' || droppable || sellable)) fail(((sfDetailP0249)=>new SfProjectCopyText("/source_9b6e73e0dec9a997fbffbfcc",`items.items[${sfDetailP0249}] 关键物品保护策略无效`,{p0:sfDetailP0249}))(sfCopyParameter(index)))
    if (consumable !== (kind === 'consumable') || consumable !== (useActionKey != null)) fail(((sfDetailP0250)=>new SfProjectCopyText("/source_e2b3fa8e96dfb85242a0cb10",`items.items[${sfDetailP0250}] 消耗品/useAction不一致`,{p0:sfDetailP0250}))(sfCopyParameter(index)))
    const modifiers = row(item.statModifiers, `items.items[${index}].statModifiers`); if (Object.keys(modifiers).some(field => !modifierFields.includes(field))) fail(((sfDetailP0251)=>new SfProjectCopyText("/source_1a9e9ed309d2b607e7d43a9d",`items.items[${sfDetailP0251}].statModifiers字段无效`,{p0:sfDetailP0251}))(sfCopyParameter(index))); Object.entries(modifiers).forEach(([field, value]) => numberValue(value, `items.items[${index}].statModifiers.${field}`, -1_000_000, 1_000_000))
    requireRefs(strings(item.effectKeys, `items.items[${index}].effectKeys`), effectKeys, new SfProjectCopyText("/source_580b0e6252bafc50845c2a9f",'item effect')); strings(item.sourceRefs, `items.items[${index}].sourceRefs`, 'text'); strings(item.presentationRefs, `items.items[${index}].presentationRefs`, 'text')
  })
  const fulfillmentEffects = effects.filter(effect => effect.operation === 'remove-item' && row(effect.payload, 'fulfillment').reason === 'fulfillment')
  if (fulfillmentEffects.length && Number(actions.version) < 19) fail(new SfProjectCopyText("/source_daece85d9ba1cc22c21cddca",'旧Action模块不能包含实体交付结算'))
  fulfillmentEffects.forEach(effect => {
    const owners = actionRows.filter(action => strings(action.costEffectKeys, new SfProjectCopyText("/source_0f4c85756f4c5385cae82ee4",'fulfillment costs')).includes(String(effect.key)))
    if (owners.length !== 1 || owners[0].actorScope !== 'player'
      || (owners[0].category !== 'objective-action' && !String(owners[0].key).startsWith('action.interaction.'))
      || actionRows.some(action => [...strings(action.successEffectKeys, new SfProjectCopyText("/source_a404fcb1c7f6f027b046cd3a",'fulfillment success')), ...strings(action.failureEffectKeys, new SfProjectCopyText("/source_0073cdbba070d0027e47c9c7",'fulfillment failure'))].includes(String(effect.key)))
      || rewardContracts.some(reward => strings(reward.effectKeys, new SfProjectCopyText("/source_21ab0bdb48179af47325210f",'fulfillment reward')).includes(String(effect.key)))) fail(new SfProjectCopyText("/source_ccd3e8542ab3470628970a6f",'实体交付只能属于唯一玩家目标或地点交互的成本'))
  })
  if (Number(actions.version) >= 19) actionRows.filter(action => action.category === 'objective-action' || String(action.key).startsWith('action.interaction.')).forEach(action => {
    const costs = strings(action.costEffectKeys, new SfProjectCopyText("/source_9e2958ee52ea619225507ba8",'objective fulfillment costs')).map(effectKey => effects.find(effect => effect.key === effectKey)!)
    const requirementExpressions = strings(action.requirementConditionKeys, new SfProjectCopyText("/source_5ffc803225bea220ae418299",'objective fulfillment conditions'))
      .map(conditionKey => conditions.find(condition => condition.key === conditionKey)!.expression)
    costs.forEach(effect => {
      const payload = row(effect.payload, new SfProjectCopyText("/source_8e23505aaca2b62dff03bb40",'objective fulfillment cost'))
      const item = itemRows.find(item => item.key === payload.itemKey)
      if (effect.operation !== 'remove-item' || payload.reason !== 'fulfillment' || !item || item.critical || (item.stackPolicy !== 'stacked' && (Number(actions.version) < 20 || item.unique || item.kind !== 'equipment'))
        || !Number.isSafeInteger(payload.quantity) || Number(payload.quantity) < 1 || Number(payload.quantity) > Number(item.maximumStack ?? 1)
        || !requirementExpressions.some(expression => canonicalProductProductionJsonV2(expression) === canonicalProductProductionJsonV2({
          op: 'inventory-quantity', itemKey: item.key, comparator: 'gte', value: payload.quantity,
        }))) fail(new SfProjectCopyText("/source_7ec7792bedc5cf26da1d3763",'目标交付必须原子扣除有持有条件且符合当前合同的非关键物品'))
    })
    if (new Set(costs.map(effect => row(effect.payload, new SfProjectCopyText("/source_022331bb8e1d8d541b1e0923",'objective cost')).itemKey)).size !== costs.length) fail(new SfProjectCopyText("/source_ca32d407e43939809df706cb",'目标交付不能重复扣除同种物品'))
    if (String(action.key).startsWith('action.interaction.')) {
      const interactionKey = String(action.key).slice('action.interaction.'.length)
      const flagKey = `flag.fulfillment.interaction.${interactionKey}`
      const proofKey = `effect.fulfillment.interaction.${interactionKey}`
      const proof = effects.find(effect => effect.key === proofKey)
      if (!proof || proof.operation !== 'set-world-flag'
        || canonicalProductProductionJsonV2(proof.payload) !== canonicalProductProductionJsonV2({ flagKey, value: true })
        || !strings(action.successEffectKeys, new SfProjectCopyText("/source_2954a73ebeefc64baf10a3d5",'interaction success')).includes(proofKey)
        || effects.filter(effect => effect.operation === 'set-world-flag' && row(effect.payload, new SfProjectCopyText("/source_b8ab9eb52d1e795d0703ca5b",'repair proof')).flagKey === flagKey).length !== 1
        || actionRows.some(other => other.key !== action.key && [...strings(other.costEffectKeys, new SfProjectCopyText("/source_5616e4f09a0d0ade7938deef",'repair costs')), ...strings(other.successEffectKeys, new SfProjectCopyText("/source_db55bc452a59c27acb0b3483",'repair success')), ...strings(other.failureEffectKeys, new SfProjectCopyText("/source_ff9f89be06c5e87a9aaadd8b",'repair failure'))].includes(proofKey))
        || rewardContracts.some(reward => strings(reward.effectKeys, new SfProjectCopyText("/source_31f6650156700b16e29a74e1",'repair reward')).includes(proofKey))
        || costs.length > 0 && !requirementExpressions.some(expression => canonicalProductProductionJsonV2(expression) === canonicalProductProductionJsonV2({
          op: 'not', condition: { op: 'world-flag', flagKey, value: true },
        }))) fail(new SfProjectCopyText("/source_31dedad0c78c66967c309731",'地点实体操作必须唯一记录证据并防止重复扣料'))
    }
  })
  dropTables.forEach((item, index) => {
    if (item.algorithm !== 'weighted-item-then-quantity-v1' || item.rolls !== 1) fail(((sfDetailP0252)=>new SfProjectCopyText("/source_dc6bd6532b8b3f95f4d840e3",`items.dropTables[${sfDetailP0252}] 算法或首版rolls无效`,{p0:sfDetailP0252}))(sfCopyParameter(index)))
    requireRefs(strings(item.conditionKeys, `items.dropTables[${index}].conditionKeys`), conditionKeys, new SfProjectCopyText("/source_15a3ad20550e69a0c6105886",'drop condition'))
    const entryRows = array(item.entries, `items.dropTables[${index}].entries`)
    if (!entryRows.length || entryRows.length > 63) fail(((sfDetailP0253)=>new SfProjectCopyText("/source_416f959136a7d89c9d15d03e",`items.dropTables[${sfDetailP0253}].entries数量无效`,{p0:sfDetailP0253}))(sfCopyParameter(index)))
    const entryItemKeys = new Set<string>()
    entryRows.forEach((entry, entryIndex) => {
      const parsed = row(entry, `items.dropTables[${index}].entries[${entryIndex}]`)
      exact(parsed, ['itemKey', 'minimum', 'maximum', 'weight', 'uniquePolicy', 'quantityEffects'], `items.dropTables[${index}].entries[${entryIndex}]`)
      const itemKey = key(parsed.itemKey, new SfProjectCopyText("/source_a5e344fee0cdc2de989bae33",'drop item')); requireRef(itemKey, itemKeys, new SfProjectCopyText("/source_a5e344fee0cdc2de989bae33",'drop item'))
      if (entryItemKeys.has(itemKey)) fail(((sfDetailP0254,sfDetailP113)=>new SfProjectCopyText("/source_36475d5e3402998d1a80ea9b",`items.dropTables[${sfDetailP0254}]不能重复物品:${sfDetailP113}`,{p0:sfDetailP0254,p1:sfDetailP113}))(sfCopyParameter(index),sfCopyParameter(itemKey))); entryItemKeys.add(itemKey)
      const minimum = int(parsed.minimum, new SfProjectCopyText("/source_6ee5be97f492fffde1e085cc",'drop minimum'), 1, 1_000_000); const maximum = int(parsed.maximum, new SfProjectCopyText("/source_c2eb90af26ac65e0b7e270ca",'drop maximum'), 1, 1_000_000)
      if (minimum > maximum || maximum - minimum > 99) fail(new SfProjectCopyText("/source_c14ed9351ab8665eed6943c9",'drop数量范围无效'))
      int(parsed.weight, new SfProjectCopyText("/source_017dfe43848c54bf0c34c966",'drop weight'), 1, 1_000_000); if (parsed.uniquePolicy !== 'reject') fail(new SfProjectCopyText("/source_1beb6d9ddc79017353b17e88",'首版唯一掉落策略只能reject'))
      const quantityEffects = catalog(parsed.quantityEffects, `items.dropTables[${index}].entries[${entryIndex}].quantityEffects`, ['quantity', 'effectKey'])
      const quantities = quantityEffects.map((mapping, mappingIndex) => {
        const quantity = int(mapping.quantity, ((sfDetailP0255)=>new SfProjectCopyText("/source_457a20541aaf61063bf45a5b",`drop quantityEffects[${sfDetailP0255}].quantity`,{p0:sfDetailP0255}))(sfCopyParameter(mappingIndex)), minimum, maximum)
        const effectKey = key(mapping.effectKey, ((sfDetailP0256)=>new SfProjectCopyText("/source_375e7c3f6abea979d36b58cc",`drop quantityEffects[${sfDetailP0256}].effectKey`,{p0:sfDetailP0256}))(sfCopyParameter(mappingIndex))); requireRef(effectKey, effectKeys, new SfProjectCopyText("/source_4807d10a6f9290cf8758a3a3",'drop grant effect'))
        const effect = effects.find(candidate => candidate.key === effectKey)!
        if (effect.operation !== 'grant-item') fail(((sfDetailP0257)=>new SfProjectCopyText("/source_98528e0d7589cf3e1ae2eb8e",`drop quantity effect必须是grant-item:${sfDetailP0257}`,{p0:sfDetailP0257}))(sfCopyParameter(effectKey)))
        const payload = row(effect.payload, ((sfDetailP0258)=>new SfProjectCopyText("/source_8d6ec7d3e9b016d13a11490c",`drop quantity effect ${sfDetailP0258}`,{p0:sfDetailP0258}))(sfCopyParameter(effectKey)))
        if (payload.itemKey !== itemKey || payload.quantity !== quantity) fail(((sfDetailP0259)=>new SfProjectCopyText("/source_4ca4dea96b647b7814b73336",`drop quantity effect与物品/数量不一致:${sfDetailP0259}`,{p0:sfDetailP0259}))(sfCopyParameter(effectKey)))
        return quantity
      })
      const expected = Array.from({ length: maximum - minimum + 1 }, (_, offset) => minimum + offset)
      requireSameKeys(quantities.map(String), expected.map(String), ((sfDetailP0260)=>new SfProjectCopyText("/source_a5a7dde18b2b32cc49601be3",`drop ${sfDetailP0260} quantity coverage`,{p0:sfDetailP0260}))(sfCopyParameter(itemKey)))
    })
  })
  const rewardAllowed = new Set(['claim-quest-reward', 'grant-experience', 'grant-item', 'learn-skill', 'learn-recipe', 'change-currency', 'change-morality', 'change-faction-affinity', 'reveal-knowledge', 'reveal-location', 'unlock-fast-travel', 'set-world-flag', 'earn-achievement'])
  rewardContracts.forEach((reward, index) => {
    text(reward.title, `items.rewardContracts[${index}].title`, 2_000)
    enumValue(reward.sourceKind, ['quest', 'combat', 'exploration', 'crafting', 'system'], `items.rewardContracts[${index}].sourceKind`)
    if (reward.claimPolicy !== 'once-per-source') fail(((sfDetailP0261)=>new SfProjectCopyText("/source_ac4b7dbf95e4b2d45ddfe217",`items.rewardContracts[${sfDetailP0261}].claimPolicy无效`,{p0:sfDetailP0261}))(sfCopyParameter(index)))
    int(reward.expectedMinutes, `items.rewardContracts[${index}].expectedMinutes`, 0, 100_000)
    enumValue(reward.budgetClass, ['minor', 'standard', 'major'], `items.rewardContracts[${index}].budgetClass`)
    requireRefs(strings(reward.conditionKeys, `items.rewardContracts[${index}].conditionKeys`), conditionKeys, new SfProjectCopyText("/source_6dec2b1ae9cf16538a4ca9c7",'reward condition'))
    const directEffects = strings(reward.effectKeys, `items.rewardContracts[${index}].effectKeys`); requireRefs(directEffects, effectKeys, new SfProjectCopyText("/source_e5e39fc7158f80437184e584",'reward effect'))
    directEffects.forEach(effectKey => { if (!rewardAllowed.has(String(effects.find(effect => effect.key === effectKey)!.operation))) fail(((sfDetailP0262)=>new SfProjectCopyText("/source_a2930f715a1139a390bb7ec4",`reward包含非奖励Effect:${sfDetailP0262}`,{p0:sfDetailP0262}))(sfCopyParameter(effectKey))) })
    requireRefs(strings(reward.dropTableKeys, `items.rewardContracts[${index}].dropTableKeys`), dropTableKeys, new SfProjectCopyText("/source_7c75a704b94910f88c0eedc5",'reward drop table'))
    if (!directEffects.length && !array(reward.dropTableKeys, `items.rewardContracts[${index}].dropTableKeys`).length) fail(((sfDetailP0263)=>new SfProjectCopyText("/source_5536f7616ed032b78bcbaaf6",`reward不能为空:${sfDetailP0263}`,{p0:sfDetailP0263}))(sfCopyParameter(String(reward.key))))
  })
  if (!legacyQuestModule) {
    const questRewardOwners = new Map<string, string>()
    questRows.forEach(quest => {
      const questKey = String(quest.key)
      const rewardEffectKeys = strings(quest.rewardEffectKeys, ((sfDetailP0264)=>new SfProjectCopyText("/source_1eb12426ecba58f9ae429644",`quest ${sfDetailP0264} rewardEffectKeys`,{p0:sfDetailP0264}))(sfCopyParameter(questKey)))
      const rewardContractKey = nullableKey(quest.rewardContractKey, ((sfDetailP0265)=>new SfProjectCopyText("/source_61df22f1ef3aafda10936933",`quest ${sfDetailP0265} rewardContractKey`,{p0:sfDetailP0265}))(sfCopyParameter(questKey)))
      const claimActionKey = nullableKey(quest.claimActionKey, ((sfDetailP0266)=>new SfProjectCopyText("/source_335ab8b0a963c6f5f40ce698",`quest ${sfDetailP0266} claimActionKey`,{p0:sfDetailP0266}))(sfCopyParameter(questKey)))
      if (!rewardEffectKeys.length) {
        if (rewardContractKey != null || claimActionKey != null) fail(((sfDetailP0267)=>new SfProjectCopyText("/source_378c4c2dfdcb21e9eba10111",`无奖励任务不能声明RewardContract或领取Action:${sfDetailP0267}`,{p0:sfDetailP0267}))(sfCopyParameter(questKey)))
        return
      }
      if (!rewardContractKey || !claimActionKey) fail(((sfDetailP0268)=>new SfProjectCopyText("/source_5405914da39fa909a615fa7b",`有奖励任务必须同时声明RewardContract与领取Action:${sfDetailP0268}`,{p0:sfDetailP0268}))(sfCopyParameter(questKey)))
      requireRef(rewardContractKey, rewardContractKeys, new SfProjectCopyText("/source_4a5dbe58300190071a99c4a7",'quest reward contract'))
      const priorOwner = questRewardOwners.get(rewardContractKey)
      if (priorOwner) fail(((sfDetailP0269,sfDetailP114,sfDetailP23)=>new SfProjectCopyText("/source_35fbaca1c808abce41e4984e",`Quest RewardContract不能跨任务共享:${sfDetailP0269}:${sfDetailP114}:${sfDetailP23}`,{p0:sfDetailP0269,p1:sfDetailP114,p2:sfDetailP23}))(sfCopyParameter(rewardContractKey),sfCopyParameter(priorOwner),sfCopyParameter(questKey)))
      questRewardOwners.set(rewardContractKey, questKey)
      const reward = rewardContracts.find(candidate => candidate.key === rewardContractKey)!
      if (reward.sourceKind !== 'quest') fail(((sfDetailP0270)=>new SfProjectCopyText("/source_2827fa458e38f1a5bf8afa5c",`任务RewardContract来源必须为quest:${sfDetailP0270}`,{p0:sfDetailP0270}))(sfCopyParameter(rewardContractKey)))
      requireSameKeys(strings(reward.effectKeys, ((sfDetailP0272)=>new SfProjectCopyText("/source_e798a2ad3cf84c8ad4ad1b97",`reward ${sfDetailP0272} effectKeys`,{p0:sfDetailP0272}))(sfCopyParameter(rewardContractKey))), rewardEffectKeys, ((sfDetailP0271)=>new SfProjectCopyText("/source_8357fb7d3604f8568e392175",`quest ${sfDetailP0271} reward effects`,{p0:sfDetailP0271}))(sfCopyParameter(questKey)))
      const claimEffects = rewardEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
        .filter(effect => effect.operation === 'claim-quest-reward')
      const claimPayload = claimEffects.length === 1 ? row(claimEffects[0].payload, ((sfDetailP0273)=>new SfProjectCopyText("/source_fca6e494d03a18c2d65e76a9",`quest ${sfDetailP0273} claim reward payload`,{p0:sfDetailP0273}))(sfCopyParameter(questKey))) : null
      if (!claimPayload || claimPayload.questKey !== questKey || claimPayload.rewardKey !== rewardContractKey) fail(((sfDetailP0274)=>new SfProjectCopyText("/source_5c8ef3dbc86d532b415de429",`任务奖励必须包含唯一且自洽的领取标记Effect:${sfDetailP0274}`,{p0:sfDetailP0274}))(sfCopyParameter(questKey)))
      const claimAction = actionRows.find(action => action.key === claimActionKey) ?? fail(((sfDetailP0275)=>new SfProjectCopyText("/source_23c6673f486ab8d41f51d950",`任务领取Action不存在:${sfDetailP0275}`,{p0:sfDetailP0275}))(sfCopyParameter(claimActionKey)))
      if (claimAction.category !== 'claim-reward' || claimAction.actorScope !== 'player' || claimAction.targetScope !== 'quest'
        || strings(claimAction.requirementConditionKeys, ((sfDetailP0276)=>new SfProjectCopyText("/source_4f08980c3b8a5faaed758780",`claim action ${sfDetailP0276} requirements`,{p0:sfDetailP0276}))(sfCopyParameter(claimActionKey))).length
        || strings(claimAction.costEffectKeys, ((sfDetailP0277)=>new SfProjectCopyText("/source_f83fcf6a51e61c8402d1d7c2",`claim action ${sfDetailP0277} costs`,{p0:sfDetailP0277}))(sfCopyParameter(claimActionKey))).length
        || strings(claimAction.successEffectKeys, ((sfDetailP0278)=>new SfProjectCopyText("/source_777bd79beed6257d941bc6dd",`claim action ${sfDetailP0278} success`,{p0:sfDetailP0278}))(sfCopyParameter(claimActionKey))).length
        || strings(claimAction.failureEffectKeys, ((sfDetailP0279)=>new SfProjectCopyText("/source_662a14b8fcce6dd8fcc1a755",`claim action ${sfDetailP0279} failures`,{p0:sfDetailP0279}))(sfCopyParameter(claimActionKey))).length
        || claimAction.confirmationPolicy !== 'never' || claimAction.repeatPolicy !== 'repeatable'
        || claimAction.cooldownMinutes != null || claimAction.timeCostMinutes !== 0) fail(((sfDetailP0280)=>new SfProjectCopyText("/source_7f315ebee6a12144e0cfd2ba",`任务领取Action合同无效:${sfDetailP0280}`,{p0:sfDetailP0280}))(sfCopyParameter(claimActionKey)))
    })
    rewardContracts.filter(reward => reward.sourceKind === 'quest').forEach(reward => {
      if (!questRewardOwners.has(String(reward.key))) fail(((sfDetailP0281)=>new SfProjectCopyText("/source_98f6dd6fdc7c6420f6c09cff",`quest来源RewardContract必须绑定一个任务:${sfDetailP0281}`,{p0:sfDetailP0281}))(sfCopyParameter(String(reward.key))))
    })
    actionRows.filter(action => action.category === 'claim-reward').forEach(action => {
      const owners = questRows.filter(quest => quest.claimActionKey === action.key)
      if (owners.length !== 1) fail(((sfDetailP0282)=>new SfProjectCopyText("/source_1d4feed131cafc14480d231a",`领取Action必须且只能属于一个任务:${sfDetailP0282}`,{p0:sfDetailP0282}))(sfCopyParameter(String(action.key))))
    })
    effects.filter(effect => effect.operation === 'claim-quest-reward').forEach(effect => {
      const owners = rewardContracts.filter(reward => reward.sourceKind === 'quest'
        && strings(reward.effectKeys, ((sfDetailP0283)=>new SfProjectCopyText("/source_100587964ec1fa2088b4019a",`reward ${sfDetailP0283} effects`,{p0:sfDetailP0283}))(sfCopyParameter(String(reward.key)))).includes(String(effect.key)))
      if (owners.length !== 1) fail(((sfDetailP0284)=>new SfProjectCopyText("/source_9a50cf73734b016bfd4cb848",`任务奖励领取标记Effect必须且只能属于一个RewardContract:${sfDetailP0284}`,{p0:sfDetailP0284}))(sfCopyParameter(String(effect.key))))
    })
  }
  requireRefs(strings(build.startingItemKeys, 'actors.player.build.startingItemKeys'), itemKeys, new SfProjectCopyText("/source_23af6d10e9a2d1fb8b1bfeea",'player starting item'))
  itemRows.filter(item => item.useActionKey != null).forEach(item => {
    const action = actionRows.find(candidate => candidate.key === item.useActionKey) ?? fail(((sfDetailP0285)=>new SfProjectCopyText("/source_696c6f30b6d666a13b1cee4e",`物品useAction不存在:${sfDetailP0285}`,{p0:sfDetailP0285}))(sfCopyParameter(String(item.key))))
    const costEffectKeys = strings(action.costEffectKeys, ((sfDetailP0286)=>new SfProjectCopyText("/source_ec4d31bd2b0f9e03a36e49de",`item ${sfDetailP0286} use cost effects`,{p0:sfDetailP0286}))(sfCopyParameter(String(item.key))))
    const ownedEffects = [
      ...costEffectKeys,
      ...strings(action.successEffectKeys, ((sfDetailP0287)=>new SfProjectCopyText("/source_b0e4b030828c749deb91fda0",`item ${sfDetailP0287} use success effects`,{p0:sfDetailP0287}))(sfCopyParameter(String(item.key)))),
      ...strings(action.failureEffectKeys, ((sfDetailP0288)=>new SfProjectCopyText("/source_c1d2dfcdf595d98f0fe5d705",`item ${sfDetailP0288} use failure effects`,{p0:sfDetailP0288}))(sfCopyParameter(String(item.key)))),
    ].map(effectKey => effects.find(effect => effect.key === effectKey)!)
    const removeEffects = costEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
      .filter(effect => effect.operation === 'remove-item' && row(effect.payload, ((sfDetailP0289)=>new SfProjectCopyText("/source_ef831eea697e22b4c5c74240",`item ${sfDetailP0289} remove payload`,{p0:sfDetailP0289}))(sfCopyParameter(String(item.key)))).reason === 'consume')
    const allRemoveEffects = ownedEffects
      .filter(effect => effect.operation === 'remove-item' && row(effect.payload, ((sfDetailP0290)=>new SfProjectCopyText("/source_3f4eaf347203d59d28862d4d",`item ${sfDetailP0290} owned remove payload`,{p0:sfDetailP0290}))(sfCopyParameter(String(item.key)))).reason === 'consume')
    const consumePayload = removeEffects.length === 1
      ? row(removeEffects[0].payload, ((sfDetailP0291)=>new SfProjectCopyText("/source_d3bc722e2b5fd6cbe49082af",`item ${sfDetailP0291} consume payload`,{p0:sfDetailP0291}))(sfCopyParameter(String(item.key))))
      : null
    if (action.category !== 'use' || action.actorScope !== 'player' || action.targetScope !== 'item'
      || removeEffects.length !== 1 || allRemoveEffects.length !== 1
      || consumePayload?.itemKey !== item.key || consumePayload?.quantity !== 1) {
      fail(((sfDetailP0292)=>new SfProjectCopyText("/source_85c2f2ca7f01e37eef210017",`物品${sfDetailP0292}的useAction必须由玩家固定消费一件自身`,{p0:sfDetailP0292}))(sfCopyParameter(String(item.key))))
    }
    requireSameKeys(strings(action.successEffectKeys, ((sfDetailP0294)=>new SfProjectCopyText("/source_b0e4b030828c749deb91fda0",`item ${sfDetailP0294} use success effects`,{p0:sfDetailP0294}))(sfCopyParameter(String(item.key)))), strings(item.effectKeys, ((sfDetailP0295)=>new SfProjectCopyText("/source_9d0255009c0b88671750dd5d",`item ${sfDetailP0295} effects`,{p0:sfDetailP0295}))(sfCopyParameter(String(item.key)))), ((sfDetailP0293)=>new SfProjectCopyText("/source_dbd9ced4a76431cc5bf04778",`item ${sfDetailP0293} use effects`,{p0:sfDetailP0293}))(sfCopyParameter(String(item.key))))
  })
  itemRows.filter(item => item.kind === 'equipment').forEach(item => {
    for (const [mode, actionKeyField] of [['equip', 'equipActionKey'], ['unequip', 'unequipActionKey']] as const) {
      const actionKey = key(item[actionKeyField], ((sfDetailP0296,sfDetailP115)=>new SfProjectCopyText("/source_19ed82536afeddc0f7235707",`item ${sfDetailP0296} ${sfDetailP115}ActionKey`,{p0:sfDetailP0296,p1:sfDetailP115}))(sfCopyParameter(String(item.key)),sfCopyParameter(mode)))
      const action = actionRows.find(candidate => candidate.key === actionKey) ?? fail(((sfDetailP0297)=>new SfProjectCopyText("/source_293319bfe57e71ec39f4d1fe",`装备Action不存在:${sfDetailP0297}`,{p0:sfDetailP0297}))(sfCopyParameter(actionKey)))
      const successEffects = strings(action.successEffectKeys, ((sfDetailP0298,sfDetailP116)=>new SfProjectCopyText("/source_0ca7aed747989e7de0c25b57",`item ${sfDetailP0298} ${sfDetailP116} success effects`,{p0:sfDetailP0298,p1:sfDetailP116}))(sfCopyParameter(String(item.key)),sfCopyParameter(mode)))
        .map(effectKey => effects.find(effect => effect.key === effectKey)!)
      const equipmentEffects = successEffects.filter(effect => effect.operation === `${mode}-item`)
      if (action.category !== mode || action.actorScope !== 'player' || action.targetScope !== 'item' || strings(action.costEffectKeys, ((sfDetailP0299,sfDetailP117)=>new SfProjectCopyText("/source_49b12398170ec33fdce13c7e",`item ${sfDetailP0299} ${sfDetailP117} costs`,{p0:sfDetailP0299,p1:sfDetailP117}))(sfCopyParameter(String(item.key)),sfCopyParameter(mode))).length
        || strings(action.failureEffectKeys, ((sfDetailP0300,sfDetailP118)=>new SfProjectCopyText("/source_0c6ab9abb7017765b741dd68",`item ${sfDetailP0300} ${sfDetailP118} failures`,{p0:sfDetailP0300,p1:sfDetailP118}))(sfCopyParameter(String(item.key)),sfCopyParameter(mode))).length || successEffects.length !== 1
        || equipmentEffects.length !== 1 || row(equipmentEffects[0].payload, ((sfDetailP0301,sfDetailP119)=>new SfProjectCopyText("/source_7c9a993290d8d873e4aee420",`item ${sfDetailP0301} ${sfDetailP119} payload`,{p0:sfDetailP0301,p1:sfDetailP119}))(sfCopyParameter(String(item.key)),sfCopyParameter(mode))).itemKey !== item.key
        || action.confirmationPolicy !== 'never' || action.repeatPolicy !== 'repeatable') fail(((sfDetailP0302,sfDetailP120)=>new SfProjectCopyText("/source_f9640afdf0c34c48c78b61e3",`物品${sfDetailP0302}的${sfDetailP120}Action不符合装备事务`,{p0:sfDetailP0302,p1:sfDetailP120}))(sfCopyParameter(String(item.key)),sfCopyParameter(mode)))
      if (mode === 'equip') {
        const requirements = new Set(strings(action.requirementConditionKeys, ((sfDetailP0303)=>new SfProjectCopyText("/source_42c93bffff8df5b935dfa02a",`item ${sfDetailP0303} equip requirements`,{p0:sfDetailP0303}))(sfCopyParameter(String(item.key)))))
        strings(item.equipConditionKeys, ((sfDetailP0304)=>new SfProjectCopyText("/source_3baf412677d4a87cfafe2f61",`item ${sfDetailP0304} equip conditions`,{p0:sfDetailP0304}))(sfCopyParameter(String(item.key)))).forEach(conditionKey => {
          if (!requirements.has(conditionKey)) fail(((sfDetailP0305,sfDetailP121)=>new SfProjectCopyText("/source_3ae54274eabea608b5970c3c",`物品${sfDetailP0305}的装备Action缺少条件:${sfDetailP121}`,{p0:sfDetailP0305,p1:sfDetailP121}))(sfCopyParameter(String(item.key)),sfCopyParameter(conditionKey)))
        })
      }
    }
  })
  actionRows.filter(action => action.category === 'drop' || (!economyActionModule && action.category === 'sell')).forEach(action => {
    const reason = action.category === 'drop' ? 'drop' : 'sell'
    const costEffectKeys = strings(action.costEffectKeys, ((sfDetailP0306)=>new SfProjectCopyText("/source_cae997efbd185ba66a4a0616",`item action ${sfDetailP0306} cost effects`,{p0:sfDetailP0306}))(sfCopyParameter(String(action.key))))
    const removal = costEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
      .filter(effect => effect.operation === 'remove-item' && row(effect.payload, ((sfDetailP0307)=>new SfProjectCopyText("/source_ebf79cfae208ea3457833afb",`item action ${sfDetailP0307} payload`,{p0:sfDetailP0307}))(sfCopyParameter(String(action.key)))).reason === reason)
    const allRemoval = [
      ...costEffectKeys,
      ...strings(action.successEffectKeys, ((sfDetailP0308)=>new SfProjectCopyText("/source_447861d078c7ba7595fabf99",`item action ${sfDetailP0308} success effects`,{p0:sfDetailP0308}))(sfCopyParameter(String(action.key)))),
      ...strings(action.failureEffectKeys, ((sfDetailP0309)=>new SfProjectCopyText("/source_64aa6f70494d0b09da2195d1",`item action ${sfDetailP0309} failure effects`,{p0:sfDetailP0309}))(sfCopyParameter(String(action.key)))),
    ].map(effectKey => effects.find(effect => effect.key === effectKey)!)
      .filter(effect => effect.operation === 'remove-item'
        && row(effect.payload, ((sfDetailP0310)=>new SfProjectCopyText("/source_1baac6bd1cd8738e32114844",`item action ${sfDetailP0310} owned payload`,{p0:sfDetailP0310}))(sfCopyParameter(String(action.key)))).reason === reason)
    if (action.targetScope !== 'item' || removal.length !== 1 || allRemoval.length !== 1) fail(((sfDetailP0311,sfDetailP122)=>new SfProjectCopyText("/source_9fa1cb4de611301f8a310acc",`物品Action没有唯一${sfDetailP0311}移除Effect:${sfDetailP122}`,{p0:sfDetailP0311,p1:sfDetailP122}))(sfCopyParameter(reason),sfCopyParameter(String(action.key))))
    const removalPayload = row(removal[0].payload, ((sfDetailP0312)=>new SfProjectCopyText("/source_27ca27b77711c2d5106ea262",`item action ${sfDetailP0312} removal`,{p0:sfDetailP0312}))(sfCopyParameter(String(action.key))))
    const itemKey = key(removalPayload.itemKey, ((sfDetailP0313)=>new SfProjectCopyText("/source_cfbdd7ae4fa312b6b6247f8d",`item action ${sfDetailP0313} itemKey`,{p0:sfDetailP0313}))(sfCopyParameter(String(action.key))))
    const definition = itemRows.find(item => item.key === itemKey) ?? fail(((sfDetailP0314)=>new SfProjectCopyText("/source_f154512aa520994fb79fd6b6",`物品Action引用不存在:${sfDetailP0314}`,{p0:sfDetailP0314}))(sfCopyParameter(itemKey)))
    if ((reason === 'drop' && definition.droppable !== true) || (reason === 'sell' && definition.sellable !== true)) fail(((sfDetailP0315,sfDetailP123)=>new SfProjectCopyText("/source_dcf5e805998de8d0d7171414",`物品Action违反${sfDetailP0315}保护:${sfDetailP123}`,{p0:sfDetailP0315,p1:sfDetailP123}))(sfCopyParameter(reason),sfCopyParameter(itemKey)))
    if (reason === 'drop' && (action.actorScope !== 'player' || removalPayload.quantity !== 1
      || action.confirmationPolicy !== 'always')) {
      fail(((sfDetailP0316)=>new SfProjectCopyText("/source_831a0d42d444c55b11a16ef7",`丢弃Action必须由玩家固定移除一件并二次确认:${sfDetailP0316}`,{p0:sfDetailP0316}))(sfCopyParameter(String(action.key))))
    }
  })

  const combat = versioned(packageValue, 'combat', [1, 2, 3, 4])
  const legacyCombatModule = combat.version === 1
  const structuredStatusCombatModule = combat.version === 4
  const combatResolutionModule = combat.version === 3 || structuredStatusCombatModule
  if (scaledCombatActionModule !== structuredProgressionModule
    || structuredProgressionModule !== structuredStatusCombatModule) {
    fail(new SfProjectCopyText("/source_62910fac9a1f5cd9b54569ce",'Action v17、Progression v2与Combat v4必须严格三联发布'))
  }
  exact(combat, legacyCombatModule
    ? ['version', 'rules', 'enemies', 'encounters']
    : structuredStatusCombatModule
      ? ['version', 'rules', 'difficultyProfiles', 'resolution', 'skillResolutions', 'strategyProfiles', 'enemies', 'encounters']
      : combatResolutionModule
      ? ['version', 'rules', 'difficultyProfiles', 'resolution', 'skillResolutions', 'transientPlayerStatusKeys', 'strategyProfiles', 'enemies', 'encounters']
      : ['version', 'rules', 'difficultyProfiles', 'strategyProfiles', 'enemies', 'encounters'], 'combat')
  if (combatResolutionActionModule !== combatResolutionModule) fail(new SfProjectCopyText("/source_ea9e08528c064db36e664853",'Action v11与Combat v3必须成对发布'))
  const combatRules = row(combat.rules, 'combat.rules'); exact(combatRules, ['difficulty', 'defaultAttackHits', 'playerPartyLimit', 'allowFriendlyNpcCombatants', 'allowElements', 'allowEscape'], 'combat.rules'); if (combatRules.difficulty !== 'standard' || combatRules.defaultAttackHits !== true || combatRules.playerPartyLimit !== 1 || combatRules.allowFriendlyNpcCombatants !== false || combatRules.allowElements !== false || combatRules.allowEscape !== true) fail(new SfProjectCopyText("/source_21654cb28646a65d81c205af",'combat.rules不符合首版冻结边界'))
  const difficultyProfiles = legacyCombatModule ? [{
    key: 'standard', label: '标准', enemyHealthMultiplier: 1, enemyDamageMultiplier: 1, rewardMultiplier: 1,
  }] : catalog(combat.difficultyProfiles, 'combat.difficultyProfiles', [
    'key', 'label', 'enemyHealthMultiplier', 'enemyDamageMultiplier', 'rewardMultiplier',
  ])
  const difficultyProfileKeys = keysOf(difficultyProfiles, 'combat.difficultyProfiles')
  if (difficultyProfiles.length !== 1 || !difficultyProfileKeys.has('standard')) fail(new SfProjectCopyText("/source_80711eff3b8a8c3ccb65b5ef",'首版必须且只能定义standard难度'))
  difficultyProfiles.forEach((item, index) => {
    if (item.key !== 'standard') fail(((sfDetailP0317)=>new SfProjectCopyText("/source_7a9f767dd73ba906e72537d7",`combat.difficultyProfiles[${sfDetailP0317}].key只能为standard`,{p0:sfDetailP0317}))(sfCopyParameter(index)))
    text(item.label, `combat.difficultyProfiles[${index}].label`, 100)
    if (item.enemyHealthMultiplier !== 1 || item.enemyDamageMultiplier !== 1 || item.rewardMultiplier !== 1) {
      fail(new SfProjectCopyText("/source_d40fd4dc726d2c2021e65093",'standard难度倍率必须固定为1'))
    }
  })
  const resolution = combatResolutionModule ? row(combat.resolution, 'combat.resolution') : {
    algorithm: 'bounded-physical-v1', criticalRollMaximum: 10_000,
    criticalChanceCapBasisPoints: 5_000,
    criticalMultiplierNumerator: 3, criticalMultiplierDenominator: 2,
    minimumDamage: 1, maximumDamage: 1_000_000_000,
  }
  exact(resolution, ['algorithm', 'criticalRollMaximum', 'criticalChanceCapBasisPoints', 'criticalMultiplierNumerator', 'criticalMultiplierDenominator', 'minimumDamage', 'maximumDamage'], 'combat.resolution')
  if (resolution.algorithm !== 'bounded-physical-v1' || resolution.criticalRollMaximum !== 10_000) fail(new SfProjectCopyText("/source_652c8e5ed8c0f7236bccef88",'combat.resolution算法或随机精度无效'))
  int(resolution.criticalChanceCapBasisPoints, 'combat.resolution.criticalChanceCapBasisPoints', 0, 10_000)
  const criticalMultiplierNumerator = int(resolution.criticalMultiplierNumerator, 'combat.resolution.criticalMultiplierNumerator', 1, 100)
  const criticalMultiplierDenominator = int(resolution.criticalMultiplierDenominator, 'combat.resolution.criticalMultiplierDenominator', 1, 100)
  if (criticalMultiplierNumerator < criticalMultiplierDenominator) fail(new SfProjectCopyText("/source_75a7c0a6bb451af6b1073ad6",'暴击倍率不能低于普通伤害'))
  const minimumDamage = int(resolution.minimumDamage, 'combat.resolution.minimumDamage', 0, 1_000_000_000)
  const maximumDamage = int(resolution.maximumDamage, 'combat.resolution.maximumDamage', 1, 1_000_000_000)
  if (minimumDamage > maximumDamage) fail(new SfProjectCopyText("/source_7dbb4b0b4c31a4912396fa50",'combat.resolution伤害上下界无效'))
  const skillResolutions = combatResolutionModule
    ? catalog(combat.skillResolutions, 'combat.skillResolutions', ['skillKey', 'powerNumerator', 'powerDenominator', 'flatDamage'])
    : skills.filter(skill => skill.activation === 'active' && skill.kind === 'attack').map(skill => ({
        skillKey: skill.key, powerNumerator: 1, powerDenominator: 1, flatDamage: 0,
      }))
  const skillResolutionKeys = skillResolutions.map((item, index) => key(item.skillKey, `combat.skillResolutions[${index}].skillKey`))
  if (new Set(skillResolutionKeys).size !== skillResolutionKeys.length) fail(new SfProjectCopyText("/source_d1746dac20a732f5de5486a6",'combat.skillResolutions.skillKey不能重复'))
  skillResolutions.forEach((item, index) => {
    const skillKey = key(item.skillKey, `combat.skillResolutions[${index}].skillKey`)
    const skill = skills.find(candidate => candidate.key === skillKey)
    if (!skill || skill.activation !== 'active' || skill.kind !== 'attack') fail(((sfDetailP0318)=>new SfProjectCopyText("/source_c682b7c9914a1b7a042c5e16",`伤害公式只能绑定主动攻击技能:${sfDetailP0318}`,{p0:sfDetailP0318}))(sfCopyParameter(skillKey)))
    int(item.powerNumerator, `combat.skillResolutions[${index}].powerNumerator`, 0, 100)
    int(item.powerDenominator, `combat.skillResolutions[${index}].powerDenominator`, 1, 100)
    int(item.flatDamage, `combat.skillResolutions[${index}].flatDamage`, 0, maximumDamage)
  })
  requireSameKeys(skillResolutions.map(item => String(item.skillKey)), skills.filter(skill => skill.activation === 'active' && skill.kind === 'attack').map(skill => String(skill.key)), new SfProjectCopyText("/source_7aefbf103ffb6561c1bad266",'主动攻击技能伤害公式覆盖'))
  const transientPlayerStatusKeys = combat.version === 3 ? strings(combat.transientPlayerStatusKeys, 'combat.transientPlayerStatusKeys') : []
  requireRefs(transientPlayerStatusKeys, statusKeys, new SfProjectCopyText("/source_dccfe70058998ab7b9d60fc3",'combat transient player status'))
  const legacyEnemies = legacyCombatModule
    ? catalog(combat.enemies, 'combat.enemies', ['key', 'familyKey', 'title', 'level', 'maximumHealth', 'attack', 'defense', 'criticalChance', 'initiative', 'skillKeys', 'dropTableKey'])
    : []
  const strategyProfiles = legacyCombatModule ? legacyEnemies.map(item => ({
    key: `strategy.legacy.${String(item.key)}`, title: `${String(item.title)}旧版策略`, selection: 'ordered-skill-priority',
    prioritySkillKeys: strings(item.skillKeys, ((sfDetailP0319)=>new SfProjectCopyText("/source_30f32269c5142024694a4ed7",`combat enemy ${sfDetailP0319} skillKeys`,{p0:sfDetailP0319}))(sfCopyParameter(String(item.key)))),
    fallbackSkillKey: strings(item.skillKeys, ((sfDetailP0320)=>new SfProjectCopyText("/source_30f32269c5142024694a4ed7",`combat enemy ${sfDetailP0320} skillKeys`,{p0:sfDetailP0320}))(sfCopyParameter(String(item.key))))[0],
  })) : catalog(combat.strategyProfiles, 'combat.strategyProfiles', ['key', 'title', 'selection', 'prioritySkillKeys', 'fallbackSkillKey'])
  const strategyProfileKeys = keysOf(strategyProfiles, 'combat.strategyProfiles')
  strategyProfiles.forEach((item, index) => {
    text(item.title, `combat.strategyProfiles[${index}].title`, 2_000)
    if (item.selection !== 'ordered-skill-priority') fail(((sfDetailP0321)=>new SfProjectCopyText("/source_8e5e6c7a013989e8cd095187",`combat.strategyProfiles[${sfDetailP0321}].selection无效`,{p0:sfDetailP0321}))(sfCopyParameter(index)))
    const prioritySkillKeys = strings(item.prioritySkillKeys, `combat.strategyProfiles[${index}].prioritySkillKeys`)
    if (!prioritySkillKeys.length) fail(((sfDetailP0322)=>new SfProjectCopyText("/source_82fc78913055d0ca6295b80b",`combat.strategyProfiles[${sfDetailP0322}]必须配置技能优先级`,{p0:sfDetailP0322}))(sfCopyParameter(index)))
    requireRefs(prioritySkillKeys, skillKeys, new SfProjectCopyText("/source_928f5cdb95f4fcbed6a8596b",'combat strategy skill'))
    const fallbackSkillKey = key(item.fallbackSkillKey, `combat.strategyProfiles[${index}].fallbackSkillKey`)
    if (!prioritySkillKeys.includes(fallbackSkillKey)) fail(((sfDetailP0323)=>new SfProjectCopyText("/source_1f5eda1091bed1b7c544a2be",`combat.strategyProfiles[${sfDetailP0323}].fallbackSkillKey必须包含在优先级中`,{p0:sfDetailP0323}))(sfCopyParameter(index)))
    prioritySkillKeys.forEach(skillKey => {
      if (skills.find(skill => skill.key === skillKey)?.activation !== 'active') fail(((sfDetailP0324)=>new SfProjectCopyText("/source_6a810f13222cf25e52a6a7d9",`敌人策略只能选择主动技能:${sfDetailP0324}`,{p0:sfDetailP0324}))(sfCopyParameter(skillKey)))
    })
  })
  const enemies: Row[] = legacyCombatModule ? legacyEnemies.map(item => ({
    ...structuredClone(item), description: String(item.title), tags: [],
    strategyProfileKey: `strategy.legacy.${String(item.key)}`,
    sourceRefs: [`legacy:combat:${String(item.key)}`], presentationRefs: [],
  })) : catalog(combat.enemies, 'combat.enemies', [
    'key', 'familyKey', 'title', 'description', 'tags', 'level', 'maximumHealth', 'attack', 'defense', 'criticalChance',
    'initiative', 'skillKeys', 'strategyProfileKey', 'dropTableKey', 'sourceRefs', 'presentationRefs',
  ])
  const enemyKeys = keysOf(enemies, 'combat.enemies')
  if (!enemyKeys.size) fail(new SfProjectCopyText("/source_7610ebffbe066983eb605e91",'首版至少需要一个敌人定义'))
  const combatMediaSlotKeys = new Set(packageValue.mediaManifest.slotKeys)
  enemies.forEach((item, index) => {
    key(item.familyKey, `combat.enemies[${index}].familyKey`); text(item.title, `combat.enemies[${index}].title`, 2_000)
    text(item.description, `combat.enemies[${index}].description`); strings(item.tags, `combat.enemies[${index}].tags`, 'text')
    int(item.level, `combat.enemies[${index}].level`, 1, maximumLevel); int(item.maximumHealth, `combat.enemies[${index}].maximumHealth`, 1, 1_000_000_000)
    int(item.attack, `combat.enemies[${index}].attack`, 0, 1_000_000_000); int(item.defense, `combat.enemies[${index}].defense`, 0, 1_000_000_000)
    numberValue(item.criticalChance, `combat.enemies[${index}].criticalChance`, 0, 1)
    numberValue(item.initiative, `combat.enemies[${index}].initiative`, 0, 1_000_000)
    const enemySkillKeys = strings(item.skillKeys, `combat.enemies[${index}].skillKeys`)
    if (!enemySkillKeys.length) fail(((sfDetailP0325)=>new SfProjectCopyText("/source_d2975db203ac758b1cf6fa41",`combat.enemies[${sfDetailP0325}]必须配置至少一个技能`,{p0:sfDetailP0325}))(sfCopyParameter(index)))
    requireRefs(enemySkillKeys, skillKeys, new SfProjectCopyText("/source_c11d0ad552a6d871a68a3886",'enemy skill'))
    const strategyProfileKey = key(item.strategyProfileKey, `combat.enemies[${index}].strategyProfileKey`)
    requireRef(strategyProfileKey, strategyProfileKeys, new SfProjectCopyText("/source_6e5ea09ce583ce9c78be1106",'enemy strategy profile'))
    const strategy = strategyProfiles.find(profile => profile.key === strategyProfileKey)!
    requireRefs(strings(strategy.prioritySkillKeys, ((sfDetailP0327)=>new SfProjectCopyText("/source_f3945d49affb79e1aeb28df9",`enemy ${sfDetailP0327} strategy skills`,{p0:sfDetailP0327}))(sfCopyParameter(String(item.key)))), new Set(enemySkillKeys), ((sfDetailP0326)=>new SfProjectCopyText("/source_a8fd3d2266757d4c9954ee3d",`enemy ${sfDetailP0326} strategy skill`,{p0:sfDetailP0326}))(sfCopyParameter(String(item.key))))
    requireRef(nullableKey(item.dropTableKey, `combat.enemies[${index}].dropTableKey`), dropTableKeys, new SfProjectCopyText("/source_bbd5e2fbeeea8386c35ea0b5",'enemy drop table'))
    const sourceRefs = strings(item.sourceRefs, `combat.enemies[${index}].sourceRefs`, 'text')
    if (!sourceRefs.length) fail(((sfDetailP0328)=>new SfProjectCopyText("/source_e5c018ecc672ebff286cc396",`combat.enemies[${sfDetailP0328}]必须说明来源`,{p0:sfDetailP0328}))(sfCopyParameter(index)))
    requireRefs(strings(item.presentationRefs, `combat.enemies[${index}].presentationRefs`), combatMediaSlotKeys, new SfProjectCopyText("/source_270a2a61f4b19199ce640656",'enemy presentation slot'))
  })
  if (!legacyCombatModule) strategyProfiles.forEach(profile => {
    if (!enemies.some(enemy => enemy.strategyProfileKey === profile.key)) fail(((sfDetailP0329)=>new SfProjectCopyText("/source_0e7e1490352a9d284bb802de",`敌人策略没有使用者:${sfDetailP0329}`,{p0:sfDetailP0329}))(sfCopyParameter(String(profile.key))))
  })
  const legacyEncounters = legacyCombatModule
    ? catalog(combat.encounters, 'combat.encounters', ['key', 'title', 'locationKey', 'enemyKeys', 'recommendedLevel', 'intensity', 'escapeAllowed', 'victoryEffectKeys'])
    : []
  legacyEncounters.forEach((item, index) => requireRefs(strings(item.victoryEffectKeys, `combat.encounters[${index}].victoryEffectKeys`), effectKeys, new SfProjectCopyText("/source_a013fa45e648e34f2f547727",'legacy encounter victory effect')))
  const encounters: Row[] = legacyCombatModule ? legacyEncounters.map(item => ({
    key: item.key, title: item.title, description: String(item.title), locationKey: item.locationKey, questKeys: [],
    enemyGroups: strings(item.enemyKeys, ((sfDetailP0330)=>new SfProjectCopyText("/source_3e20e10fadae31e385adccfa",`combat encounter ${sfDetailP0330} enemyKeys`,{p0:sfDetailP0330}))(sfCopyParameter(String(item.key)))).map((enemyKey, index) => ({
      key: `group.legacy.${String(item.key)}.${index + 1}`, enemyKey, count: 1, order: index + 1,
    })),
    recommendedLevel: item.recommendedLevel,
    levelBand: { minimum: item.recommendedLevel, maximum: item.recommendedLevel }, difficultyProfileKey: 'standard',
    intensity: item.intensity,
    escapePolicy: { allowed: item.escapeAllowed, failureConsumesTurn: true },
    defeatPolicy: { kind: 'retry-or-respawn', preservesWorldProgress: true }, rewardContractKey: null,
    openingText: String(item.title), victoryText: '你赢得了这场战斗。', defeatText: '你战败了，可以重试或返回复活点。',
    sourceRefs: [`legacy:combat:${String(item.key)}`], presentationRefs: [],
  })) : catalog(combat.encounters, 'combat.encounters', [
    'key', 'title', 'description', 'locationKey', 'questKeys', 'enemyGroups', 'recommendedLevel', 'levelBand',
    'difficultyProfileKey', 'intensity', 'escapePolicy', 'defeatPolicy', 'rewardContractKey', 'openingText', 'victoryText',
    'defeatText', 'sourceRefs', 'presentationRefs',
  ])
  const encounterKeys = keysOf(encounters, 'combat.encounters')
  if (!encounterKeys.size) fail(new SfProjectCopyText("/source_3741f51d5f806ab2a19ea7f3",'首版至少需要一个遭遇定义'))
  const combatRewardOwners = new Map<string, string>()
  encounters.forEach((item, index) => {
    const label = `combat.encounters[${index}]`
    text(item.title, sfCopyPath(["",".title"],[sfCopyParameter(label)]), 2_000); text(item.description, sfCopyPath(["",".description"],[sfCopyParameter(label)]))
    requireRef(key(item.locationKey, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)])), locationKeys, new SfProjectCopyText("/source_d9cf49403c508d87112509b0",'encounter location'))
    requireRefs(strings(item.questKeys, sfCopyPath(["",".questKeys"],[sfCopyParameter(label)])), questKeys, new SfProjectCopyText("/source_28112b2ae54264e7cdd105f2",'encounter quest'))
    const groups = catalog(item.enemyGroups, sfCopyPath(["",".enemyGroups"],[sfCopyParameter(label)]), ['key', 'enemyKey', 'count', 'order'])
    keysOf(groups, sfCopyPath(["",".enemyGroups"],[sfCopyParameter(label)]))
    if (!groups.length) fail(((sfDetailP0331)=>new SfProjectCopyText("/source_e66eb577b61d736236055220",`${sfDetailP0331}必须配置至少一个敌人组`,{p0:sfDetailP0331}))(sfCopyParameter(label)))
    let totalEnemies = 0
    groups.forEach((group, groupIndex) => {
      requireRef(key(group.enemyKey, sfCopyPath(["",".enemyGroups[","].enemyKey"],[sfCopyParameter(label),sfCopyParameter(groupIndex)])), enemyKeys, new SfProjectCopyText("/source_be27bd5e8554aed28ae4da9a",'encounter enemy'))
      totalEnemies += int(group.count, sfCopyPath(["",".enemyGroups[","].count"],[sfCopyParameter(label),sfCopyParameter(groupIndex)]), 1, 8)
      const order = int(group.order, sfCopyPath(["",".enemyGroups[","].order"],[sfCopyParameter(label),sfCopyParameter(groupIndex)]), 1, groups.length)
      if (order !== groupIndex + 1) fail(((sfDetailP0332)=>new SfProjectCopyText("/source_c7a7eb87dd1ea115f294b90d",`${sfDetailP0332}.enemyGroups.order必须按数组顺序从1连续递增`,{p0:sfDetailP0332}))(sfCopyParameter(label)))
    })
    if (totalEnemies > 8) fail(((sfDetailP0333)=>new SfProjectCopyText("/source_0fb86a9c93b39059568175f2",`${sfDetailP0333}首版敌人数不能超过8`,{p0:sfDetailP0333}))(sfCopyParameter(label)))
    const recommendedLevel = int(item.recommendedLevel, sfCopyPath(["",".recommendedLevel"],[sfCopyParameter(label)]), 1, maximumLevel)
    const levelBand = row(item.levelBand, sfCopyPath(["",".levelBand"],[sfCopyParameter(label)])); exact(levelBand, ['minimum', 'maximum'], sfCopyPath(["",".levelBand"],[sfCopyParameter(label)]))
    const minimum = int(levelBand.minimum, sfCopyPath(["",".levelBand.minimum"],[sfCopyParameter(label)]), 1, maximumLevel)
    const maximum = int(levelBand.maximum, sfCopyPath(["",".levelBand.maximum"],[sfCopyParameter(label)]), 1, maximumLevel)
    if (minimum > maximum || recommendedLevel < minimum || recommendedLevel > maximum) fail(((sfDetailP0334)=>new SfProjectCopyText("/source_f5de03e335d9b5249b9255e2",`${sfDetailP0334}.levelBand与推荐等级不一致`,{p0:sfDetailP0334}))(sfCopyParameter(label)))
    if (key(item.difficultyProfileKey, sfCopyPath(["",".difficultyProfileKey"],[sfCopyParameter(label)])) !== 'standard') fail(((sfDetailP0335)=>new SfProjectCopyText("/source_d15bbceba98945d645b506c1",`${sfDetailP0335}首版只能使用standard难度`,{p0:sfDetailP0335}))(sfCopyParameter(label)))
    enumValue(item.intensity, ['ordinary', 'dangerous', 'boss'], sfCopyPath(["",".intensity"],[sfCopyParameter(label)]))
    const escapePolicy = row(item.escapePolicy, sfCopyPath(["",".escapePolicy"],[sfCopyParameter(label)])); exact(escapePolicy, ['allowed', 'failureConsumesTurn'], sfCopyPath(["",".escapePolicy"],[sfCopyParameter(label)]))
    const escapeAllowed = bool(escapePolicy.allowed, sfCopyPath(["",".escapePolicy.allowed"],[sfCopyParameter(label)]))
    if (escapePolicy.failureConsumesTurn !== true || (escapeAllowed && combatRules.allowEscape !== true)) fail(((sfDetailP0336)=>new SfProjectCopyText("/source_46f04e1dc1672dec646e342d",`${sfDetailP0336}.escapePolicy不符合首版规则`,{p0:sfDetailP0336}))(sfCopyParameter(label)))
    const defeatPolicy = row(item.defeatPolicy, sfCopyPath(["",".defeatPolicy"],[sfCopyParameter(label)])); exact(defeatPolicy, ['kind', 'preservesWorldProgress'], sfCopyPath(["",".defeatPolicy"],[sfCopyParameter(label)]))
    if (defeatPolicy.kind !== 'retry-or-respawn' || defeatPolicy.preservesWorldProgress !== true) fail(((sfDetailP0337)=>new SfProjectCopyText("/source_45868455a037ab6474412b0b",`${sfDetailP0337}.defeatPolicy不符合首版失败恢复边界`,{p0:sfDetailP0337}))(sfCopyParameter(label)))
    const rewardContractKey = nullableKey(item.rewardContractKey, sfCopyPath(["",".rewardContractKey"],[sfCopyParameter(label)]))
    const encounterDropTableKeys = [...new Set(groups.flatMap(group => {
      const enemy = enemies.find(candidate => candidate.key === group.enemyKey)!
      const dropTableKey = nullableKey(enemy.dropTableKey, ((sfDetailP0338)=>new SfProjectCopyText("/source_9b5eb5070327ce460c292360",`encounter ${sfDetailP0338} enemy drop table`,{p0:sfDetailP0338}))(sfCopyParameter(String(item.key))))
      return dropTableKey ? [dropTableKey] : []
    }))]
    if (!legacyCombatModule) {
      if (!rewardContractKey) fail(((sfDetailP0339)=>new SfProjectCopyText("/source_423d8798fa17d8f077e2ed3a",`${sfDetailP0339}必须绑定战斗RewardContract`,{p0:sfDetailP0339}))(sfCopyParameter(label)))
      requireRef(rewardContractKey, rewardContractKeys, new SfProjectCopyText("/source_07215be7ffc33b7040065746",'encounter reward contract'))
      const priorOwner = combatRewardOwners.get(rewardContractKey)
      if (priorOwner) fail(((sfDetailP0340,sfDetailP124,sfDetailP24)=>new SfProjectCopyText("/source_5dd27bde6a3d95359de3f8fe",`战斗RewardContract不能跨遭遇共享:${sfDetailP0340}:${sfDetailP124}:${sfDetailP24}`,{p0:sfDetailP0340,p1:sfDetailP124,p2:sfDetailP24}))(sfCopyParameter(rewardContractKey),sfCopyParameter(priorOwner),sfCopyParameter(String(item.key))))
      combatRewardOwners.set(rewardContractKey, String(item.key))
      const reward = rewardContracts.find(candidate => candidate.key === rewardContractKey)!
      if (reward.sourceKind !== 'combat') fail(((sfDetailP0341)=>new SfProjectCopyText("/source_64e8a9db654cd74c58d2e4ae",`遭遇RewardContract来源必须为combat:${sfDetailP0341}`,{p0:sfDetailP0341}))(sfCopyParameter(rewardContractKey)))
      requireSameKeys(strings(reward.dropTableKeys, ((sfDetailP0343)=>new SfProjectCopyText("/source_5e4cb9f79b8efdaea8c64b89",`reward ${sfDetailP0343} dropTableKeys`,{p0:sfDetailP0343}))(sfCopyParameter(rewardContractKey))), encounterDropTableKeys, ((sfDetailP0342)=>new SfProjectCopyText("/source_c4555707d8c6b0de4be7aa8e",`encounter ${sfDetailP0342} drop tables`,{p0:sfDetailP0342}))(sfCopyParameter(String(item.key))))
    }
    text(item.openingText, sfCopyPath(["",".openingText"],[sfCopyParameter(label)])); text(item.victoryText, sfCopyPath(["",".victoryText"],[sfCopyParameter(label)])); text(item.defeatText, sfCopyPath(["",".defeatText"],[sfCopyParameter(label)]))
    const sourceRefs = strings(item.sourceRefs, sfCopyPath(["",".sourceRefs"],[sfCopyParameter(label)]), 'text')
    if (!sourceRefs.length) fail(((sfDetailP0344)=>new SfProjectCopyText("/source_8d88fdc041e665bb055a96c1",`${sfDetailP0344}必须说明来源`,{p0:sfDetailP0344}))(sfCopyParameter(label)))
    requireRefs(strings(item.presentationRefs, sfCopyPath(["",".presentationRefs"],[sfCopyParameter(label)])), combatMediaSlotKeys, new SfProjectCopyText("/source_6f09dc34a9550ef5715f4c62",'encounter presentation slot'))
  })
  if (!legacyCombatModule) rewardContracts.filter(reward => reward.sourceKind === 'combat').forEach(reward => {
    if (!combatRewardOwners.has(String(reward.key))) fail(((sfDetailP0345)=>new SfProjectCopyText("/source_53f03501e03a65e656874e40",`combat来源RewardContract必须绑定一个遭遇:${sfDetailP0345}`,{p0:sfDetailP0345}))(sfCopyParameter(String(reward.key))))
  })
  const startCombatActions = actionRows.filter(action => action.category === 'start-combat')
  const expectedStartOperation = legacyCombatModule ? 'start-combat' : 'initialize-combat'
  startCombatActions.forEach(action => {
    const startEffects = strings(action.successEffectKeys, ((sfDetailP0346)=>new SfProjectCopyText("/source_be82f82bea9c7aea7cc9075d",`start-combat ${sfDetailP0346} success effects`,{p0:sfDetailP0346}))(sfCopyParameter(String(action.key))))
      .map(effectKey => effects.find(effect => effect.key === effectKey)!)
      .filter(effect => effect.operation === expectedStartOperation)
    if (action.actorScope !== 'player' || action.targetScope !== 'encounter' || startEffects.length !== 1
      || strings(action.successEffectKeys, ((sfDetailP0347)=>new SfProjectCopyText("/source_be82f82bea9c7aea7cc9075d",`start-combat ${sfDetailP0347} success effects`,{p0:sfDetailP0347}))(sfCopyParameter(String(action.key)))).length !== 1
      || strings(action.costEffectKeys, ((sfDetailP0348)=>new SfProjectCopyText("/source_f96c1372273e9687b97f1e1a",`start-combat ${sfDetailP0348} costs`,{p0:sfDetailP0348}))(sfCopyParameter(String(action.key)))).length
      || strings(action.failureEffectKeys, ((sfDetailP0349)=>new SfProjectCopyText("/source_6526dbea0a81f7616bd8a8ce",`start-combat ${sfDetailP0349} failures`,{p0:sfDetailP0349}))(sfCopyParameter(String(action.key)))).length
      || action.confirmationPolicy !== 'never' || action.timeCostMinutes !== 0) fail(((sfDetailP0350)=>new SfProjectCopyText("/source_d23287ac509432e9730247e8",`start-combat Action必须绑定唯一遭遇目标:${sfDetailP0350}`,{p0:sfDetailP0350}))(sfCopyParameter(String(action.key))))
    const encounterKey = key(row(startEffects[0].payload, ((sfDetailP0352)=>new SfProjectCopyText("/source_ecade013907100706834af0f",`start-combat ${sfDetailP0352} payload`,{p0:sfDetailP0352}))(sfCopyParameter(String(action.key)))).encounterKey, ((sfDetailP0351)=>new SfProjectCopyText("/source_ff312b3560df1ce7a56220e7",`start-combat ${sfDetailP0351} encounterKey`,{p0:sfDetailP0351}))(sfCopyParameter(String(action.key))))
    const encounter = encounters.find(item => item.key === encounterKey) ?? fail(((sfDetailP0353)=>new SfProjectCopyText("/source_fdfa5002892b82e4b2c5eb91",`start-combat Action遭遇不存在:${sfDetailP0353}`,{p0:sfDetailP0353}))(sfCopyParameter(encounterKey)))
    requireSameKeys(strings(action.locationKeys, ((sfDetailP0355)=>new SfProjectCopyText("/source_fcc3362e0cf5f36a5f52097d",`start-combat ${sfDetailP0355} locationKeys`,{p0:sfDetailP0355}))(sfCopyParameter(String(action.key)))), [String(encounter.locationKey)], ((sfDetailP0354)=>new SfProjectCopyText("/source_2559c3b2e944256906c1edd4",`start-combat ${sfDetailP0354} location`,{p0:sfDetailP0354}))(sfCopyParameter(String(action.key))))
  })
  if (!legacyCombatModule) encounters.forEach(encounter => {
    const owners = startCombatActions.filter(action => strings(action.successEffectKeys, ((sfDetailP0356)=>new SfProjectCopyText("/source_70bec0a53450a7697100b9bc",`start-combat ${sfDetailP0356} effects`,{p0:sfDetailP0356}))(sfCopyParameter(String(action.key)))).some(effectKey => {
      const effect = effects.find(candidate => candidate.key === effectKey)!
      return effect.operation === 'initialize-combat' && row(effect.payload, ((sfDetailP0357)=>new SfProjectCopyText("/source_7a41174f8694e2a6445f06bd",`start-combat effect ${sfDetailP0357}`,{p0:sfDetailP0357}))(sfCopyParameter(effectKey))).encounterKey === encounter.key
    }))
    if (owners.length !== 1) fail(((sfDetailP0358)=>new SfProjectCopyText("/source_8f88b6700f19667f9ee72bac",`每个遭遇必须且只能由一个start-combat Action进入:${sfDetailP0358}`,{p0:sfDetailP0358}))(sfCopyParameter(String(encounter.key))))
  })
  if (combatStateActionModule) {
    const settlementActions = actionRows.filter(action => action.category === 'combat-state-action')
    const settlementEffects = effects.filter(effect => effect.operation === 'settle-combat-state')
    if (settlementActions.length !== 1 || settlementEffects.length !== 1) fail(new SfProjectCopyText("/source_4a6985521136478966a01a64",'Action v9必须且只能定义一个战斗阶段Action/Effect'))
    const action = settlementActions[0]
    const settlementActionEffectKeys = strings(action.successEffectKeys, new SfProjectCopyText("/source_66094172695d8fc855b5cc80",'combat state action success effects'))
    if (action.actorScope !== 'system' || action.targetScope !== 'encounter'
      || strings(action.locationKeys, new SfProjectCopyText("/source_4bfc1f1a677061cc0d2c1053",'combat state action locations')).length
      || strings(action.requirementConditionKeys, new SfProjectCopyText("/source_47cb7d2efb7d2217396588af",'combat state action requirements')).length
      || strings(action.costEffectKeys, new SfProjectCopyText("/source_e7571d1669702c9eced27574",'combat state action costs')).length
      || strings(action.failureEffectKeys, new SfProjectCopyText("/source_b1a4bea39f5c3051e339691c",'combat state action failures')).length
      || settlementActionEffectKeys.length !== 1
      || settlementActionEffectKeys[0] !== settlementEffects[0].key
      || action.timeCostMinutes !== 0 || action.confirmationPolicy !== 'never'
      || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) fail(new SfProjectCopyText("/source_4348f7f045f8c7bf952938f3",'战斗阶段Action合同无效'))
    const forbiddenLegacyEffects = effects.filter(effect => ['start-combat', 'resolve-combat'].includes(String(effect.operation)))
    if (forbiddenLegacyEffects.length) fail(new SfProjectCopyText("/source_4013829bce1d8d4aecac7d21",'Combat v2不能包含旧start-combat/resolve-combat Effect'))
  } else if (effects.some(effect => ['initialize-combat', 'settle-combat-state'].includes(String(effect.operation)))) {
    fail(new SfProjectCopyText("/source_d92e1e5348c8a1816b798cf7",'旧Action/Combat版本不能包含v2战斗Effect'))
  }
  const performCombatEffects = effects.filter(effect => effect.operation === 'perform-combat-action')
  if (combatOperationActionModule) {
    const combatActionCategories = new Set(['combat-basic-attack', 'combat-skill', 'combat-item', 'combat-enemy-skill', 'escape'])
    const combatActions = actionRows.filter(action => combatActionCategories.has(String(action.category)))
    const markerOwner = new Map<string, string>()
    const markerFor = (action: Row) => {
      const markerKeys = [...strings(action.costEffectKeys, ((sfDetailP0359)=>new SfProjectCopyText("/source_2bd4b7e2717236de24eabdf2",`combat action ${sfDetailP0359} costs`,{p0:sfDetailP0359}))(sfCopyParameter(String(action.key)))), ...strings(action.successEffectKeys, ((sfDetailP0360)=>new SfProjectCopyText("/source_178045ae8f1e7d10d14d00be",`combat action ${sfDetailP0360} success`,{p0:sfDetailP0360}))(sfCopyParameter(String(action.key))))]
        .filter(effectKey => effects.find(effect => effect.key === effectKey)?.operation === 'perform-combat-action')
      if (markerKeys.length !== 1) fail(((sfDetailP0361)=>new SfProjectCopyText("/source_374a04d7084a8fefc0fc2cdb",`战斗操作必须绑定唯一perform-combat-action Effect:${sfDetailP0361}`,{p0:sfDetailP0361}))(sfCopyParameter(String(action.key))))
      if (!strings(action.successEffectKeys, ((sfDetailP0362)=>new SfProjectCopyText("/source_178045ae8f1e7d10d14d00be",`combat action ${sfDetailP0362} success`,{p0:sfDetailP0362}))(sfCopyParameter(String(action.key)))).includes(markerKeys[0])) fail(((sfDetailP0363)=>new SfProjectCopyText("/source_3811260f5476056b43039916",`perform-combat-action必须属于成功Effect:${sfDetailP0363}`,{p0:sfDetailP0363}))(sfCopyParameter(String(action.key))))
      const prior = markerOwner.get(markerKeys[0]); if (prior) fail(((sfDetailP0364,sfDetailP125,sfDetailP25)=>new SfProjectCopyText("/source_7e5bfe3dbe8d124cc34dab0c",`perform-combat-action不能跨Action共享:${sfDetailP0364}:${sfDetailP125}:${sfDetailP25}`,{p0:sfDetailP0364,p1:sfDetailP125,p2:sfDetailP25}))(sfCopyParameter(markerKeys[0]),sfCopyParameter(prior),sfCopyParameter(String(action.key))))
      markerOwner.set(markerKeys[0], String(action.key))
      const effect = effects.find(candidate => candidate.key === markerKeys[0])!
      const payload = row(effect.payload, ((sfDetailP0365)=>new SfProjectCopyText("/source_4796e2812e6c88ac6b975611",`combat action ${sfDetailP0365} marker payload`,{p0:sfDetailP0365}))(sfCopyParameter(String(action.key))))
      exact(payload, ['kind', 'skillKey', 'itemKey'], ((sfDetailP0366)=>new SfProjectCopyText("/source_4796e2812e6c88ac6b975611",`combat action ${sfDetailP0366} marker payload`,{p0:sfDetailP0366}))(sfCopyParameter(String(action.key))))
      return { effect, payload }
    }
    combatActions.forEach(action => {
      const actionKey = String(action.key); const category = String(action.category); const { effect, payload } = markerFor(action)
      const kind = enumValue(payload.kind, ['basic-attack', 'skill', 'item', 'escape', 'enemy-skill'], ((sfDetailP0367)=>new SfProjectCopyText("/source_5a692097b90abe0fc064b957",`combat action ${sfDetailP0367} kind`,{p0:sfDetailP0367}))(sfCopyParameter(actionKey)))
      const expectedCategory = kind === 'basic-attack' ? 'combat-basic-attack' : kind === 'skill' ? 'combat-skill' : kind === 'item' ? 'combat-item' : kind === 'enemy-skill' ? 'combat-enemy-skill' : 'escape'
      if (category !== expectedCategory || strings(action.locationKeys, ((sfDetailP0368)=>new SfProjectCopyText("/source_ca5feb174b188519e36fb5a1",`combat action ${sfDetailP0368} locations`,{p0:sfDetailP0368}))(sfCopyParameter(actionKey))).length
        || strings(action.failureEffectKeys, ((sfDetailP0369)=>new SfProjectCopyText("/source_b6e5a333fb18c1a925185a6d",`combat action ${sfDetailP0369} failures`,{p0:sfDetailP0369}))(sfCopyParameter(actionKey))).length || action.timeCostMinutes !== 0
        || action.confirmationPolicy !== 'never' || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) fail(((sfDetailP0370)=>new SfProjectCopyText("/source_8a0f025c6c07443294ae7a88",`战斗操作Action基础合同无效:${sfDetailP0370}`,{p0:sfDetailP0370}))(sfCopyParameter(actionKey)))
      const costEffectKeys = strings(action.costEffectKeys, ((sfDetailP0371)=>new SfProjectCopyText("/source_2bd4b7e2717236de24eabdf2",`combat action ${sfDetailP0371} costs`,{p0:sfDetailP0371}))(sfCopyParameter(actionKey)))
      const successEffectKeys = strings(action.successEffectKeys, ((sfDetailP0372)=>new SfProjectCopyText("/source_178045ae8f1e7d10d14d00be",`combat action ${sfDetailP0372} success`,{p0:sfDetailP0372}))(sfCopyParameter(actionKey)))
      if (kind === 'basic-attack' || kind === 'skill' || kind === 'enemy-skill') {
        const skillKey = key(payload.skillKey, ((sfDetailP0373)=>new SfProjectCopyText("/source_0fea3f7fc7fbd4e2b3585b12",`combat action ${sfDetailP0373} skillKey`,{p0:sfDetailP0373}))(sfCopyParameter(actionKey))); requireRef(skillKey, skillKeys, new SfProjectCopyText("/source_424d1b62380d6d1fb92d1e6b",'combat action skill'))
        if (payload.itemKey != null) fail(((sfDetailP0374)=>new SfProjectCopyText("/source_7feb7101b5427eb8ff9341a0",`技能战斗Action不能绑定itemKey:${sfDetailP0374}`,{p0:sfDetailP0374}))(sfCopyParameter(actionKey)))
        const skill = skills.find(candidate => candidate.key === skillKey)!
        if (skill.activation !== 'active') fail(((sfDetailP0375)=>new SfProjectCopyText("/source_f2887b25b177f468925e743a",`战斗Action不能绑定被动技能:${sfDetailP0375}`,{p0:sfDetailP0375}))(sfCopyParameter(actionKey)))
        const systemEnemy = kind === 'enemy-skill'
        if (action.actorScope !== (systemEnemy ? 'system' : 'player')) fail(((sfDetailP0376)=>new SfProjectCopyText("/source_1a278d2e6490aab816d415e5",`战斗技能Action actorScope无效:${sfDetailP0376}`,{p0:sfDetailP0376}))(sfCopyParameter(actionKey)))
        const expectedTargetScope = systemEnemy || skill.target !== 'single-enemy' ? 'none' : 'combatant'
        if (action.targetScope !== expectedTargetScope) fail(((sfDetailP0377)=>new SfProjectCopyText("/source_a723e14a7315fccc30044fed",`战斗技能Action targetScope无效:${sfDetailP0377}`,{p0:sfDetailP0377}))(sfCopyParameter(actionKey)))
        requireSameKeys(strings(action.requirementConditionKeys, ((sfDetailP0379)=>new SfProjectCopyText("/source_efb88388b93094985e93a9bd",`combat action ${sfDetailP0379} requirements`,{p0:sfDetailP0379}))(sfCopyParameter(actionKey))), systemEnemy ? [] : strings(skill.useConditionKeys, ((sfDetailP0380)=>new SfProjectCopyText("/source_83cfb4ac2f52bee8eb729082",`skill ${sfDetailP0380} use conditions`,{p0:sfDetailP0380}))(sfCopyParameter(skillKey))), ((sfDetailP0378)=>new SfProjectCopyText("/source_6fea5cafdfe725687f523169",`combat action ${sfDetailP0378} conditions`,{p0:sfDetailP0378}))(sfCopyParameter(actionKey)))
        if (systemEnemy && Number(skill.resourceCost) !== 0) fail(((sfDetailP0381)=>new SfProjectCopyText("/source_4c15b8f23aec114dbede1e70",`敌人首版不能使用消耗技能资源的技能:${sfDetailP0381}`,{p0:sfDetailP0381}))(sfCopyParameter(skillKey)))
        const resourceCosts = costEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
          .filter(effect => effect.operation === 'change-player-resource' && row(effect.payload, ((sfDetailP0382)=>new SfProjectCopyText("/source_c156c7ad64d1b64335535490",`combat skill cost ${sfDetailP0382}`,{p0:sfDetailP0382}))(sfCopyParameter(effect.key))).resource === 'skill-resource')
        if (systemEnemy || Number(skill.resourceCost) === 0) {
          if (costEffectKeys.length) fail(((sfDetailP0383)=>new SfProjectCopyText("/source_83ce8960baca889038bd0dd7",`无资源消耗的战斗技能不能声明cost:${sfDetailP0383}`,{p0:sfDetailP0383}))(sfCopyParameter(actionKey)))
        } else {
          if (costEffectKeys.length !== 1 || resourceCosts.length !== 1 || row(resourceCosts[0].payload, ((sfDetailP0384)=>new SfProjectCopyText("/source_c156c7ad64d1b64335535490",`combat skill cost ${sfDetailP0384}`,{p0:sfDetailP0384}))(sfCopyParameter(resourceCosts[0].key))).amount !== -Number(skill.resourceCost)) fail(((sfDetailP0385)=>new SfProjectCopyText("/source_1501e5e5ce4993e6a6e83bc1",`战斗技能资源cost不匹配:${sfDetailP0385}`,{p0:sfDetailP0385}))(sfCopyParameter(actionKey)))
        }
        requireSameKeys(successEffectKeys, [...strings(skill.effectKeys, ((sfDetailP0387)=>new SfProjectCopyText("/source_f47247a2ee946d2cc2c155e2",`skill ${sfDetailP0387} effects`,{p0:sfDetailP0387}))(sfCopyParameter(skillKey))), String(effect.key)], ((sfDetailP0386)=>new SfProjectCopyText("/source_c56063b92bb16140c6b9ce67",`combat skill ${sfDetailP0386} success effects`,{p0:sfDetailP0386}))(sfCopyParameter(actionKey)))
        if (kind === 'basic-attack' && (Number(skill.resourceCost) !== 0 || Number(skill.cooldownTurns) !== 0)) fail(new SfProjectCopyText("/source_e57815ecdced720ef19f28b9",'普通攻击必须绑定零消耗零冷却技能'))
      } else if (kind === 'item') {
        const itemKey = key(payload.itemKey, ((sfDetailP0388)=>new SfProjectCopyText("/source_9bb7dd2368c30102c3c68baa",`combat item ${sfDetailP0388} itemKey`,{p0:sfDetailP0388}))(sfCopyParameter(actionKey))); requireRef(itemKey, itemKeys, new SfProjectCopyText("/source_5c0d0d2ed7bb64ba7b7a1dc8",'combat item'))
        if (payload.skillKey != null || action.actorScope !== 'player' || action.targetScope !== 'item') fail(((sfDetailP0389)=>new SfProjectCopyText("/source_a7f03b627d48096bd6ef9c66",`战斗道具Action范围无效:${sfDetailP0389}`,{p0:sfDetailP0389}))(sfCopyParameter(actionKey)))
        const item = itemRows.find(candidate => candidate.key === itemKey)!
        if (item.consumable !== true) fail(((sfDetailP0390)=>new SfProjectCopyText("/source_bd2261481e694806f405fad6",`战斗道具必须是消耗品:${sfDetailP0390}`,{p0:sfDetailP0390}))(sfCopyParameter(itemKey)))
        const ordinaryUseAction = actionRows.find(candidate => candidate.key === item.useActionKey) ?? fail(((sfDetailP0391)=>new SfProjectCopyText("/source_0ef34e5401626f6b98c95e16",`战斗道具缺少普通useAction:${sfDetailP0391}`,{p0:sfDetailP0391}))(sfCopyParameter(itemKey)))
        requireSameKeys(strings(action.requirementConditionKeys, ((sfDetailP0393)=>new SfProjectCopyText("/source_2061766967ce573a3133e7d6",`combat item ${sfDetailP0393} requirements`,{p0:sfDetailP0393}))(sfCopyParameter(actionKey))), strings(ordinaryUseAction.requirementConditionKeys, ((sfDetailP0394)=>new SfProjectCopyText("/source_7313f4d2f837bcfb098fa7c4",`item ${sfDetailP0394} use requirements`,{p0:sfDetailP0394}))(sfCopyParameter(itemKey))), ((sfDetailP0392)=>new SfProjectCopyText("/source_b00e9effe1dab132b8c45a99",`combat item ${sfDetailP0392} conditions`,{p0:sfDetailP0392}))(sfCopyParameter(actionKey)))
        const removals = costEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
          .filter(candidate => candidate.operation === 'remove-item' && row(candidate.payload, ((sfDetailP0395)=>new SfProjectCopyText("/source_b1ce169ca55fadcae6ad192d",`combat item removal ${sfDetailP0395}`,{p0:sfDetailP0395}))(sfCopyParameter(candidate.key))).reason === 'consume')
        if (costEffectKeys.length !== 1 || removals.length !== 1 || row(removals[0].payload, ((sfDetailP0396)=>new SfProjectCopyText("/source_b1ce169ca55fadcae6ad192d",`combat item removal ${sfDetailP0396}`,{p0:sfDetailP0396}))(sfCopyParameter(removals[0].key))).itemKey !== itemKey
          || row(removals[0].payload, ((sfDetailP0397)=>new SfProjectCopyText("/source_b1ce169ca55fadcae6ad192d",`combat item removal ${sfDetailP0397}`,{p0:sfDetailP0397}))(sfCopyParameter(removals[0].key))).quantity !== 1) fail(((sfDetailP0398)=>new SfProjectCopyText("/source_63e16666d2547ec154bf17df",`战斗道具必须精确消耗一个自身物品:${sfDetailP0398}`,{p0:sfDetailP0398}))(sfCopyParameter(actionKey)))
        requireSameKeys(successEffectKeys, [...strings(item.effectKeys, ((sfDetailP0400)=>new SfProjectCopyText("/source_9d0255009c0b88671750dd5d",`item ${sfDetailP0400} effects`,{p0:sfDetailP0400}))(sfCopyParameter(itemKey))), String(effect.key)], ((sfDetailP0399)=>new SfProjectCopyText("/source_9b6094b9e710dcd4934ec324",`combat item ${sfDetailP0399} success effects`,{p0:sfDetailP0399}))(sfCopyParameter(actionKey)))
      } else {
        if (payload.skillKey != null || payload.itemKey != null || action.actorScope !== 'player' || action.targetScope !== 'none'
          || strings(action.requirementConditionKeys, ((sfDetailP0401)=>new SfProjectCopyText("/source_6b7e9f2ba538c61fbbc92346",`escape action ${sfDetailP0401} requirements`,{p0:sfDetailP0401}))(sfCopyParameter(actionKey))).length || costEffectKeys.length
          || successEffectKeys.length !== 1 || successEffectKeys[0] !== effect.key) fail(((sfDetailP0402)=>new SfProjectCopyText("/source_228356a18f62ba42284bc6b6",`逃跑Action合同无效:${sfDetailP0402}`,{p0:sfDetailP0402}))(sfCopyParameter(actionKey)))
      }
    })
    performCombatEffects.forEach(effect => { if (!markerOwner.has(String(effect.key))) fail(((sfDetailP0403)=>new SfProjectCopyText("/source_ad16a3cdb0bea8acdfe7d34a",`perform-combat-action Effect没有唯一战斗Action owner:${sfDetailP0403}`,{p0:sfDetailP0403}))(sfCopyParameter(String(effect.key)))) })
    const markerRows = combatActions.map(action => ({ action, payload: row(effects.find(effect => markerOwner.get(String(effect.key)) === action.key)!.payload, ((sfDetailP0404)=>new SfProjectCopyText("/source_3f6543c4b3291617365b744d",`combat marker ${sfDetailP0404}`,{p0:sfDetailP0404}))(sfCopyParameter(String(action.key)))) }))
    if (markerRows.filter(row => row.payload.kind === 'basic-attack').length !== 1 || markerRows.filter(row => row.payload.kind === 'escape').length !== 1) fail(new SfProjectCopyText("/source_2192bd7f3481fc817a064683",'Action v10必须各有一个普通攻击和逃跑Action'))
    const basicAttackSkillKey = String(markerRows.find(row => row.payload.kind === 'basic-attack')!.payload.skillKey)
    const activePlayerSkillKeys = skills.filter(skill => skill.activation === 'active' && skill.key !== basicAttackSkillKey).map(skill => String(skill.key))
    requireSameKeys(markerRows.filter(row => row.payload.kind === 'skill').map(row => String(row.payload.skillKey)), activePlayerSkillKeys, new SfProjectCopyText("/source_3666d60fb4192e28bd4aa387",'玩家战斗技能Action覆盖'))
    requireSameKeys(markerRows.filter(row => row.payload.kind === 'item').map(row => String(row.payload.itemKey)), itemRows.filter(item => item.consumable === true).map(item => String(item.key)), new SfProjectCopyText("/source_a5a6eefd7cd5bd164973d07b",'玩家战斗道具Action覆盖'))
    const enemySkillKeys = [...new Set(enemies.flatMap(enemy => strings(enemy.skillKeys, ((sfDetailP0405)=>new SfProjectCopyText("/source_4264bd220e9db5419e579445",`enemy ${sfDetailP0405} skillKeys`,{p0:sfDetailP0405}))(sfCopyParameter(String(enemy.key))))))]
    requireSameKeys(markerRows.filter(row => row.payload.kind === 'enemy-skill').map(row => String(row.payload.skillKey)), enemySkillKeys, new SfProjectCopyText("/source_30fe86a5d1296ec0c300bb01",'敌人战斗技能Action覆盖'))
    strategyProfiles.forEach(strategy => {
      const fallbackSkill = skills.find(skill => skill.key === strategy.fallbackSkillKey)!
      if (Number(fallbackSkill.cooldownTurns) !== 0) fail(((sfDetailP0406)=>new SfProjectCopyText("/source_d3723ac25aad3b5994255c8b",`敌人策略fallback技能必须零冷却:${sfDetailP0406}`,{p0:sfDetailP0406}))(sfCopyParameter(String(strategy.key))))
    })
  } else if (performCombatEffects.length || actionRows.some(action => ['combat-basic-attack', 'combat-skill', 'combat-item', 'combat-enemy-skill'].includes(String(action.category)))) {
    fail(new SfProjectCopyText("/source_faf7fc258697d395b7dfab3c",'Action v1～v9不能包含正式战斗操作'))
  }
  const combatRewardActions = actionRows.filter(action => action.category === 'combat-reward-action')
  if (combatResolutionActionModule) {
    if (combatRewardActions.length !== 1) fail(new SfProjectCopyText("/source_429675b0616033ac844f6b1e",'Action v11必须且只能定义一个战斗胜利奖励Action'))
    const action = combatRewardActions[0]
    if (action.actorScope !== 'system' || action.targetScope !== 'encounter'
      || strings(action.locationKeys, new SfProjectCopyText("/source_b892672534c74d5c2245a64c",'combat reward action locations')).length
      || strings(action.requirementConditionKeys, new SfProjectCopyText("/source_3671b78b8c05b76266abe87f",'combat reward action requirements')).length
      || strings(action.costEffectKeys, new SfProjectCopyText("/source_abc60f2f29049f513ea606d6",'combat reward action costs')).length
      || strings(action.successEffectKeys, new SfProjectCopyText("/source_e771cc62dc60222894735b62",'combat reward action success')).length
      || strings(action.failureEffectKeys, new SfProjectCopyText("/source_02fd3c223250d1f6702dc4f6",'combat reward action failures')).length
      || action.timeCostMinutes !== 0 || action.confirmationPolicy !== 'never'
      || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) fail(new SfProjectCopyText("/source_8867310350dfbda084eab891",'战斗胜利奖励Action合同无效'))
  } else if (combatRewardActions.length) fail(new SfProjectCopyText("/source_d1c1c16c529eb7b4a55d4a27",'Action v1～v10不能包含战斗胜利奖励Action'))
  const normalizedCombat = {
    version: structuredStatusCombatModule ? 4 : combatResolutionModule ? 3 : 2,
    sourceVersion: legacyCombatModule ? 1 : structuredStatusCombatModule ? 4 : combatResolutionModule ? 3 : 2,
    rules: structuredClone(combatRules) as unknown as TextOpenWorldParsedModulesV1['combat']['rules'],
    difficultyProfiles: structuredClone(difficultyProfiles) as unknown as TextOpenWorldParsedModulesV1['combat']['difficultyProfiles'],
    resolution: structuredClone(resolution) as unknown as TextOpenWorldParsedModulesV1['combat']['resolution'],
    skillResolutions: structuredClone(skillResolutions) as unknown as TextOpenWorldParsedModulesV1['combat']['skillResolutions'],
    transientPlayerStatusKeys: structuredStatusCombatModule ? [] : [...transientPlayerStatusKeys],
    strategyProfiles: structuredClone(strategyProfiles) as unknown as TextOpenWorldParsedModulesV1['combat']['strategyProfiles'],
    enemies: structuredClone(enemies) as unknown as TextOpenWorldParsedModulesV1['combat']['enemies'],
    encounters: structuredClone(encounters) as unknown as TextOpenWorldParsedModulesV1['combat']['encounters'],
  } as unknown as TextOpenWorldParsedModulesV1['combat']

  const crafting = versioned(packageValue, 'crafting', [1, 2])
  const modernCrafting = Number(crafting.version) >= 2
  if (craftingActionModule !== modernCrafting) fail(new SfProjectCopyText("/source_bfd69a87725f410de7b1faa5",'Action v12与Crafting v2必须成对发布'))
  exact(crafting, modernCrafting ? ['version', 'rules', 'recipes'] : ['version', 'recipes'], 'crafting')
  const craftingRules = modernCrafting ? row(crafting.rules, 'crafting.rules') : null
  if (craftingRules) {
    exact(craftingRules, ['successPolicy', 'maximumBatchQuantity', 'maximumTotalItemUnitsPerAction'], 'crafting.rules')
    if (craftingRules.successPolicy !== 'guaranteed') fail(new SfProjectCopyText("/source_dbad0d3ba3d6093e39730252",'首版制作只能100%成功'))
    int(craftingRules.maximumBatchQuantity, 'crafting.rules.maximumBatchQuantity', 1, 1_000)
    int(craftingRules.maximumTotalItemUnitsPerAction, 'crafting.rules.maximumTotalItemUnitsPerAction', 1, 1_000_000)
  }
  const recipeFields = modernCrafting
    ? ['key', 'title', 'description', 'category', 'learnedByDefault', 'stationLocationKeys', 'requirementConditionKeys', 'ingredients', 'outputs', 'timeCostMinutes', 'presentationRefs']
    : ['key', 'title', 'description', 'learnedByDefault', 'stationLocationKeys', 'ingredients', 'outputs', 'timeCostMinutes']
  const recipes = catalog(crafting.recipes, 'crafting.recipes', recipeFields); const recipeKeys = keysOf(recipes, 'crafting.recipes')
  const normalizedRecipes = recipes.map((item, index) => {
    const label = `crafting.recipes[${index}]`
    text(item.title, sfCopyPath(["",".title"],[sfCopyParameter(label)]), 2_000); text(item.description, sfCopyPath(["",".description"],[sfCopyParameter(label)])); bool(item.learnedByDefault, sfCopyPath(["",".learnedByDefault"],[sfCopyParameter(label)]))
    const stationLocationKeys = strings(item.stationLocationKeys, sfCopyPath(["",".stationLocationKeys"],[sfCopyParameter(label)])); requireRefs(stationLocationKeys, locationKeys, new SfProjectCopyText("/source_906564973f684bf00e91cfc1",'recipe station'))
    const requirementConditionKeys = modernCrafting ? strings(item.requirementConditionKeys, sfCopyPath(["",".requirementConditionKeys"],[sfCopyParameter(label)])) : []
    requireRefs(requirementConditionKeys, conditionKeys, new SfProjectCopyText("/source_bc83857042d5b9573a867990",'recipe condition'))
    const parseItems = (field: 'ingredients' | 'outputs') => {
      const entries = array(item[field], `${label}.${field}`, modernCrafting ? 128 : 20_000).map((entry, entryIndex) => {
        const parsed = row(entry, `${label}.${field}[${entryIndex}]`); exact(parsed, ['itemKey', 'quantity'], `${label}.${field}[${entryIndex}]`)
        const itemKey = key(parsed.itemKey, `${label}.${field}[${entryIndex}].itemKey`); requireRef(itemKey, itemKeys, new SfProjectCopyText("/source_92d628a582693629df1d337d",'recipe item'))
        return { itemKey, quantity: int(parsed.quantity, `${label}.${field}[${entryIndex}].quantity`, 1, 1_000_000) }
      })
      if (modernCrafting && (!entries.length || new Set(entries.map(entry => entry.itemKey)).size !== entries.length)) fail(((sfDetailP0407,sfDetailP126)=>new SfProjectCopyText("/source_57ff5517471a7ad6385fa1cb",`${sfDetailP0407}.${sfDetailP126}必须非空且物品不能重复`,{p0:sfDetailP0407,p1:sfDetailP126}))(sfCopyParameter(label),sfCopyParameter(field)))
      return entries
    }
    const ingredients = parseItems('ingredients'); const outputs = parseItems('outputs')
    if (modernCrafting) {
      if (ingredients.some(entry => outputs.some(output => output.itemKey === entry.itemKey))) fail(((sfDetailP0408)=>new SfProjectCopyText("/source_91db6f2f8b9125443b215c42",`${sfDetailP0408}输入与输出物品不能重叠`,{p0:sfDetailP0408}))(sfCopyParameter(label)))
      ingredients.forEach(entry => {
        const definition = itemRows.find(candidate => candidate.key === entry.itemKey)!
        if (definition.critical) fail(((sfDetailP0409,sfDetailP127)=>new SfProjectCopyText("/source_074493a881880fb3bf66f2b5",`${sfDetailP0409}不能消耗关键物品:${sfDetailP127}`,{p0:sfDetailP0409,p1:sfDetailP127}))(sfCopyParameter(label),sfCopyParameter(entry.itemKey)))
        if (definition.stackPolicy !== 'stacked') fail(((sfDetailP0410,sfDetailP128)=>new SfProjectCopyText("/source_e755fc5d3ba1c06e8f99d5da",`${sfDetailP0410}首版只能消耗可堆叠材料:${sfDetailP128}`,{p0:sfDetailP0410,p1:sfDetailP128}))(sfCopyParameter(label),sfCopyParameter(entry.itemKey)))
      })
      outputs.forEach(entry => {
        const definition = itemRows.find(candidate => candidate.key === entry.itemKey)!
        if (definition.unique && entry.quantity !== 1) fail(((sfDetailP0411,sfDetailP129)=>new SfProjectCopyText("/source_b205856e7007adf75fb3e32f",`${sfDetailP0411}唯一物品单次产出必须为1:${sfDetailP129}`,{p0:sfDetailP0411,p1:sfDetailP129}))(sfCopyParameter(label),sfCopyParameter(entry.itemKey)))
      })
    }
    const timeCostMinutes = int(item.timeCostMinutes, sfCopyPath(["",".timeCostMinutes"],[sfCopyParameter(label)]), 0, 1_000_000)
    return {
      key: String(item.key), title: String(item.title), description: String(item.description),
      category: modernCrafting ? enumValue(item.category, ['consumable', 'equipment', 'tool', 'material'], sfCopyPath(["",".category"],[sfCopyParameter(label)])) : 'consumable' as const,
      learnedByDefault: Boolean(item.learnedByDefault), stationLocationKeys, requirementConditionKeys,
      ingredients, outputs, timeCostMinutes,
      presentationRefs: modernCrafting ? strings(item.presentationRefs, sfCopyPath(["",".presentationRefs"],[sfCopyParameter(label)]), 'text') : [],
    }
  })
  const performCraftEffects = effects.filter(effect => effect.operation === 'perform-crafting')
  if (craftingActionModule) {
    const maximumUnits = Number(craftingRules!.maximumTotalItemUnitsPerAction)
    normalizedRecipes.forEach(recipe => {
      const units = [...recipe.ingredients, ...recipe.outputs].reduce((sum, entry) => sum + entry.quantity, 0)
      if (units > maximumUnits) fail(((sfDetailP0412)=>new SfProjectCopyText("/source_cade851f4ae1860ecba9ecfe",`配方单份物品单位数超过事件上限:${sfDetailP0412}`,{p0:sfDetailP0412}))(sfCopyParameter(recipe.key)))
      recipe.outputs.forEach(output => {
        const definition = itemRows.find(candidate => candidate.key === output.itemKey)!
        if (definition.stackPolicy === 'stacked' && output.quantity > Number(definition.maximumStack)) fail(((sfDetailP0413,sfDetailP130)=>new SfProjectCopyText("/source_f453b642073f5afc55cca743",`配方单份产出超过物品堆叠上限:${sfDetailP0413}:${sfDetailP130}`,{p0:sfDetailP0413,p1:sfDetailP130}))(sfCopyParameter(recipe.key),sfCopyParameter(output.itemKey)))
      })
    })
    const reachableEffectKeys = new Set([
      ...actionRows.flatMap(action => [
        ...strings(action.costEffectKeys, ((sfDetailP0414)=>new SfProjectCopyText("/source_fc51ffa40a29a2c840446bbf",`action ${sfDetailP0414} cost effects`,{p0:sfDetailP0414}))(sfCopyParameter(String(action.key)))),
        ...strings(action.successEffectKeys, ((sfDetailP0415)=>new SfProjectCopyText("/source_4952e38489b2e3134810ef2c",`action ${sfDetailP0415} success effects`,{p0:sfDetailP0415}))(sfCopyParameter(String(action.key)))),
        ...strings(action.failureEffectKeys, ((sfDetailP0416)=>new SfProjectCopyText("/source_1e4fdff0a38b280fad8a3fe4",`action ${sfDetailP0416} failure effects`,{p0:sfDetailP0416}))(sfCopyParameter(String(action.key)))),
      ]),
      ...rewardContracts.flatMap(reward => strings(reward.effectKeys, ((sfDetailP0417)=>new SfProjectCopyText("/source_100587964ec1fa2088b4019a",`reward ${sfDetailP0417} effects`,{p0:sfDetailP0417}))(sfCopyParameter(String(reward.key))))),
    ])
    const learnedRecipeKeys = effects.filter(effect => effect.operation === 'learn-recipe' && reachableEffectKeys.has(String(effect.key))).map(effect => {
      const payload = row(effect.payload, ((sfDetailP0418)=>new SfProjectCopyText("/source_c655728235d5f7ef6d15dde0",`learn recipe effect ${sfDetailP0418} payload`,{p0:sfDetailP0418}))(sfCopyParameter(String(effect.key))))
      exact(payload, ['recipeKey'], ((sfDetailP0419)=>new SfProjectCopyText("/source_c655728235d5f7ef6d15dde0",`learn recipe effect ${sfDetailP0419} payload`,{p0:sfDetailP0419}))(sfCopyParameter(String(effect.key))))
      const recipeKey = key(payload.recipeKey, ((sfDetailP0420)=>new SfProjectCopyText("/source_1c55d0ae9ed01efe410b5202",`learn recipe effect ${sfDetailP0420} recipeKey`,{p0:sfDetailP0420}))(sfCopyParameter(String(effect.key))))
      requireRef(recipeKey, recipeKeys, new SfProjectCopyText("/source_d2b7ec1c061034b55b47ccbd",'learn recipe effect recipe'))
      return recipeKey
    })
    normalizedRecipes.filter(recipe => !recipe.learnedByDefault).forEach(recipe => {
      if (!learnedRecipeKeys.includes(recipe.key)) fail(((sfDetailP0421)=>new SfProjectCopyText("/source_c834c0c92fff855b70ce50b8",`非默认配方缺少learn-recipe解锁Effect:${sfDetailP0421}`,{p0:sfDetailP0421}))(sfCopyParameter(recipe.key)))
    })
    const craftActions = actionRows.filter(action => action.category === 'craft')
    if (craftActions.length !== normalizedRecipes.length) fail(new SfProjectCopyText("/source_110c3768229444b448efb935",'Crafting v2必须为每个配方定义唯一制作Action'))
    const ownedRecipeKeys = craftActions.map(action => {
      const label = ((p0) => new SfProjectCopyText('/source_a24fe82a94be9753e471a62e', `craft action ${p0}`, { p0 }))(String(action.key))
      const successEffectKeys = strings(action.successEffectKeys, sfCopyPath(["",".successEffectKeys"],[sfCopyParameter(label)]))
      const markers = successEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
        .filter(effect => effect.operation === 'perform-crafting')
      if (action.actorScope !== 'player' || action.targetScope !== 'recipe'
        || strings(action.costEffectKeys, sfCopyPath(["",".costEffectKeys"],[sfCopyParameter(label)])).length || strings(action.failureEffectKeys, sfCopyPath(["",".failureEffectKeys"],[sfCopyParameter(label)])).length
        || markers.length !== 1 || successEffectKeys.length !== (Number(actions.version) >= 19 ? 2 : 1) || action.timeCostMinutes !== 0
        || action.confirmationPolicy !== 'never' || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) fail(((sfDetailP0422)=>new SfProjectCopyText("/source_f31c2ca2f0420ee2b207881c",`${sfDetailP0422}合同无效`,{p0:sfDetailP0422}))(sfCopyParameter(label)))
      const markerPayload = row(markers[0].payload, sfCopyPath(["",".marker.payload"],[sfCopyParameter(label)])); exact(markerPayload, ['recipeKey'], sfCopyPath(["",".marker.payload"],[sfCopyParameter(label)]))
      const recipeKey = key(markerPayload.recipeKey, sfCopyPath(["",".recipeKey"],[sfCopyParameter(label)])); requireRef(recipeKey, recipeKeys, new SfProjectCopyText("/source_f968e6ca4e7c72cf3eb79c15",'craft action recipe'))
      if (Number(actions.version) >= 19) {
        const proofKey = `effect.fulfillment.recipe.${recipeKey}`
        const proofFlagKey = `flag.fulfillment.recipe.${recipeKey}`
        const proof = effects.find(effect => effect.key === proofKey)
        if (successEffectKeys[0] !== markers[0].key || successEffectKeys[1] !== proofKey
          || !proof || proof.operation !== 'set-world-flag'
          || canonicalProductProductionJsonV2(proof.payload) !== canonicalProductProductionJsonV2({ flagKey: proofFlagKey, value: true })
          || effects.filter(effect => effect.operation === 'set-world-flag'
            && row(effect.payload, new SfProjectCopyText("/source_0b56260a796996c16b086b50",'craft proof')).flagKey === proofFlagKey).length !== 1
          || actionRows.filter(candidate => [
            ...strings(candidate.costEffectKeys, new SfProjectCopyText("/source_29e9a5be149bf818f1180d75",'proof costs')), ...strings(candidate.successEffectKeys, new SfProjectCopyText("/source_d8e174087bdf746c36afb420",'proof success')),
            ...strings(candidate.failureEffectKeys, new SfProjectCopyText("/source_0b5943e06be013af052909c2",'proof failure')),
          ].includes(proofKey)).some(candidate => candidate.key !== action.key)
          || rewardContracts.some(reward => strings(reward.effectKeys, new SfProjectCopyText("/source_52e00a89ee1f08dffe64267e",'proof reward')).includes(proofKey))) {
          fail(((sfDetailP0423)=>new SfProjectCopyText("/source_b0455317c3af12561309de65",`${sfDetailP0423}真实制作证据必须由成功制作唯一写入`,{p0:sfDetailP0423}))(sfCopyParameter(label)))
        }
      }
      const recipe = normalizedRecipes.find(candidate => candidate.key === recipeKey)!
      requireSameKeys(strings(action.locationKeys, sfCopyPath(["",".locationKeys"],[sfCopyParameter(label)])), recipe.stationLocationKeys, ((sfDetailP0424)=>new SfProjectCopyText("/source_c46742e6682b11b40f559e15",`${sfDetailP0424}制作地点`,{p0:sfDetailP0424}))(sfCopyParameter(label)))
      requireSameKeys(strings(action.requirementConditionKeys, sfCopyPath(["",".requirementConditionKeys"],[sfCopyParameter(label)])), recipe.requirementConditionKeys, ((sfDetailP0425)=>new SfProjectCopyText("/source_50415489c623e4ca06e7f424",`${sfDetailP0425}制作条件`,{p0:sfDetailP0425}))(sfCopyParameter(label)))
      return recipeKey
    })
    requireSameKeys(ownedRecipeKeys, normalizedRecipes.map(recipe => recipe.key), new SfProjectCopyText("/source_87150fe6b396a4bf3bdfb564",'制作Action配方覆盖'))
    if (performCraftEffects.length !== normalizedRecipes.length) fail(new SfProjectCopyText("/source_328cc43d4660cc7741319537",'每个配方必须且只能拥有一个perform-crafting Effect'))
  } else if (performCraftEffects.length || actionRows.some(action => action.targetScope === 'recipe')) fail(new SfProjectCopyText("/source_5c65b01eda1b01a85779311d",'旧Action模块不能包含正式制作操作'))
  const normalizedCrafting: TextOpenWorldParsedModulesV1['crafting'] = {
    version: 2,
    sourceVersion: modernCrafting ? 2 : 1,
    rules: modernCrafting ? {
      successPolicy: 'guaranteed',
      maximumBatchQuantity: Number(craftingRules!.maximumBatchQuantity),
      maximumTotalItemUnitsPerAction: Number(craftingRules!.maximumTotalItemUnitsPerAction),
    } : { successPolicy: 'guaranteed', maximumBatchQuantity: 100, maximumTotalItemUnitsPerAction: 100_000 },
    recipes: normalizedRecipes,
  }

  const economy = versioned(packageValue, 'economy', [1, 2])
  const modernEconomy = Number(economy.version) >= 2
  if (economyActionModule !== modernEconomy) fail(new SfProjectCopyText("/source_368694de865d935c6c350118",'Action v13与Economy v2必须成对发布'))
  exact(economy, modernEconomy ? ['version', 'currency', 'rules', 'vendors'] : ['version', 'currency', 'vendors'], 'economy')
  const currency = row(economy.currency, 'economy.currency'); exact(currency, ['key', 'label'], 'economy.currency')
  if (currency.key !== 'currency') fail(new SfProjectCopyText("/source_ee3b2fd87dc64ea738b808b7",'首版只允许currency单货币'))
  text(currency.label, 'economy.currency.label', 100)
  const economyRules = modernEconomy ? row(economy.rules, 'economy.rules') : null
  if (economyRules) exact(economyRules, ['maximumTransactionQuantity', 'maximumTransactionTotal'], 'economy.rules')
  const maximumTransactionQuantity = modernEconomy
    ? int(economyRules!.maximumTransactionQuantity, 'economy.rules.maximumTransactionQuantity', 1, 1_000_000)
    : 100
  const maximumTransactionTotal = modernEconomy
    ? int(economyRules!.maximumTransactionTotal, 'economy.rules.maximumTransactionTotal', 1, 1_000_000_000)
    : 1_000_000_000
  const vendorRows = catalog(economy.vendors, 'economy.vendors', modernEconomy
    ? ['key', 'title', 'actorKey', 'locationKey', 'factionKey', 'buyPriceMultiplierBasisPoints', 'sellPriceMultiplierBasisPoints', 'buyCategories', 'sellCategories', 'inventoryEntries', 'availabilityConditionKeys', 'buyActionKey', 'sellActionKey']
    : ['key', 'title', 'actorKey', 'locationKey', 'factionKey', 'buyPriceMultiplier', 'sellPriceMultiplier', 'stock'])
  const vendorKeys = keysOf(vendorRows, 'economy.vendors')
  const tradeCategories = ['equipment', 'consumable', 'material', 'misc'] as const
  const normalizedVendors: TextOpenWorldParsedModulesV1['economy']['vendors'] = vendorRows.map((item, index) => {
    const label = `economy.vendors[${index}]`
    text(item.title, sfCopyPath(["",".title"],[sfCopyParameter(label)]), 2_000)
    const actorKey = key(item.actorKey, sfCopyPath(["",".actorKey"],[sfCopyParameter(label)])); requireRef(actorKey, actorKeys, new SfProjectCopyText("/source_08d1f5db77958456d22fc5e3",'vendor actor'))
    const locationKey = key(item.locationKey, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)])); requireRef(locationKey, locationKeys, new SfProjectCopyText("/source_b4f3fbe943f878ae00d2e790",'vendor location'))
    const factionKey = nullableKey(item.factionKey, sfCopyPath(["",".factionKey"],[sfCopyParameter(label)])); requireRef(factionKey, factionKeys, new SfProjectCopyText("/source_d1cf916a565e0c406591c105",'vendor faction'))
    const actor = actorRows.find(candidate => candidate.key === actorKey) ?? fail(((sfDetailP0426)=>new SfProjectCopyText("/source_7c8d8af919e0bd74b611d99d",`${sfDetailP0426}.actorKey不存在`,{p0:sfDetailP0426}))(sfCopyParameter(label)))
    if (factionKey !== actor.factionKey) fail(((sfDetailP0427)=>new SfProjectCopyText("/source_516045ae9490e7df29a576b7",`${sfDetailP0427}.factionKey必须与商店角色阵营一致`,{p0:sfDetailP0427}))(sfCopyParameter(label)))
    const buyPriceMultiplierBasisPoints = modernEconomy
      ? int(item.buyPriceMultiplierBasisPoints, sfCopyPath(["",".buyPriceMultiplierBasisPoints"],[sfCopyParameter(label)]), 100, 1_000_000)
      : Math.round(numberValue(item.buyPriceMultiplier, sfCopyPath(["",".buyPriceMultiplier"],[sfCopyParameter(label)]), 0.01, 100) * 10_000)
    const sellPriceMultiplierBasisPoints = modernEconomy
      ? int(item.sellPriceMultiplierBasisPoints, sfCopyPath(["",".sellPriceMultiplierBasisPoints"],[sfCopyParameter(label)]), 100, 1_000_000)
      : Math.round(numberValue(item.sellPriceMultiplier, sfCopyPath(["",".sellPriceMultiplier"],[sfCopyParameter(label)]), 0.01, 100) * 10_000)
    const legacyStock = modernEconomy ? [] : array(item.stock, sfCopyPath(["",".stock"],[sfCopyParameter(label)]))
    const buyCategories = modernEconomy
      ? strings(item.buyCategories, sfCopyPath(["",".buyCategories"],[sfCopyParameter(label)])).map(value => enumValue(value, tradeCategories, sfCopyPath(["",".buyCategory"],[sfCopyParameter(label)])))
      : [...new Set(legacyStock.map(entry => {
          const itemKey = key(row(entry, ((sfDetailP0429)=>new SfProjectCopyText("/source_7a0ae056de2e1cd634d6acdf",`${sfDetailP0429}.stock entry`,{p0:sfDetailP0429}))(sfCopyParameter(label))).itemKey, ((sfDetailP0428)=>new SfProjectCopyText("/source_ec448590b37f51b51e1a5e17",`${sfDetailP0428}.stock itemKey`,{p0:sfDetailP0428}))(sfCopyParameter(label)))
          return itemRows.find(candidate => candidate.key === itemKey)?.kind
        }).filter((value): value is typeof tradeCategories[number] => tradeCategories.includes(value as typeof tradeCategories[number])))]
    const sellCategories = modernEconomy
      ? strings(item.sellCategories, sfCopyPath(["",".sellCategories"],[sfCopyParameter(label)])).map(value => enumValue(value, tradeCategories, sfCopyPath(["",".sellCategory"],[sfCopyParameter(label)])))
      : [...new Set(itemRows.filter(candidate => candidate.sellable && candidate.kind !== 'quest').map(candidate => candidate.kind as typeof tradeCategories[number]))]
    if (!buyCategories.length || !sellCategories.length) fail(((sfDetailP0430)=>new SfProjectCopyText("/source_8ba97327ccda74428ffa1cff",`${sfDetailP0430}买卖类别不能为空`,{p0:sfDetailP0430}))(sfCopyParameter(label)))
    if (modernEconomy) sellCategories.forEach(category => { if (!buyCategories.includes(category)) fail(((sfDetailP0431,sfDetailP131)=>new SfProjectCopyText("/source_dc48d69bec8735a272490079",`${sfDetailP0431}首版只允许收购可重新出售的类别:${sfDetailP131}`,{p0:sfDetailP0431,p1:sfDetailP131}))(sfCopyParameter(label),sfCopyParameter(category))) })
    const inventoryRows = modernEconomy
      ? catalog(item.inventoryEntries, sfCopyPath(["",".inventoryEntries"],[sfCopyParameter(label)]), ['itemKey', 'stockPolicy', 'initialQuantity'])
      : legacyStock.map((entry, entryIndex) => {
          const parsed = row(entry, sfCopyPath(["",".stock[","]"],[sfCopyParameter(label),sfCopyParameter(entryIndex)])); exact(parsed, ['itemKey', 'quantity'], sfCopyPath(["",".stock[","]"],[sfCopyParameter(label),sfCopyParameter(entryIndex)]))
          return { itemKey: parsed.itemKey, stockPolicy: parsed.quantity == null ? 'unlimited' : 'limited', initialQuantity: parsed.quantity }
        })
    if (!inventoryRows.length) fail(((sfDetailP0432)=>new SfProjectCopyText("/source_6568a12c4f76d380af7f3286",`${sfDetailP0432}库存目录不能为空`,{p0:sfDetailP0432}))(sfCopyParameter(label)))
    const inventoryKeys = inventoryRows.map((entry, entryIndex) => {
      const entryLabel = `${label}.inventoryEntries[${entryIndex}]`
      const itemKey = key(entry.itemKey, sfCopyPath(["",".itemKey"],[sfCopyParameter(entryLabel)])); requireRef(itemKey, itemKeys, new SfProjectCopyText("/source_09af2c88e2a5c0f3b3aa6561",'vendor stock item'))
      const definition = itemRows.find(candidate => candidate.key === itemKey)!
      const stockPolicy = enumValue(entry.stockPolicy, ['unlimited', 'limited'], sfCopyPath(["",".stockPolicy"],[sfCopyParameter(entryLabel)]))
      const initialQuantity = entry.initialQuantity == null ? null : int(entry.initialQuantity, sfCopyPath(["",".initialQuantity"],[sfCopyParameter(entryLabel)]), 0, 1_000_000)
      if ((stockPolicy === 'unlimited') !== (initialQuantity == null)) fail(((sfDetailP0433)=>new SfProjectCopyText("/source_a525a12fb8698159eedf13b9",`${sfDetailP0433}库存策略与初始数量不一致`,{p0:sfDetailP0433}))(sfCopyParameter(entryLabel)))
      if (definition.critical || definition.kind === 'quest' || Number(definition.baseValue) < 1) fail(((sfDetailP0434)=>new SfProjectCopyText("/source_14a0890039c5ef0062e5e4a0",`${sfDetailP0434}不能出售关键、任务或零价值物品`,{p0:sfDetailP0434}))(sfCopyParameter(entryLabel)))
      if (!buyCategories.includes(definition.kind as typeof tradeCategories[number])) fail(((sfDetailP0435)=>new SfProjectCopyText("/source_b9467d80db6a98dc58644543",`${sfDetailP0435}物品类别不在buyCategories中`,{p0:sfDetailP0435}))(sfCopyParameter(entryLabel)))
      if (stockPolicy === 'unlimited' && definition.unique) fail(((sfDetailP0436)=>new SfProjectCopyText("/source_9cc369223c3cd1e3b88594f0",`${sfDetailP0436}唯一物品不能无限供应`,{p0:sfDetailP0436}))(sfCopyParameter(entryLabel)))
      return itemKey
    })
    if (new Set(inventoryKeys).size !== inventoryKeys.length) fail(((sfDetailP0437)=>new SfProjectCopyText("/source_df5419531f02f37fc7f74acb",`${sfDetailP0437}.inventoryEntries物品不能重复`,{p0:sfDetailP0437}))(sfCopyParameter(label)))
    const availabilityConditionKeys = modernEconomy ? strings(item.availabilityConditionKeys, sfCopyPath(["",".availabilityConditionKeys"],[sfCopyParameter(label)])) : []
    requireRefs(availabilityConditionKeys, conditionKeys, new SfProjectCopyText("/source_4f99c0456d3ac687c5ed7ce9",'vendor availability condition'))
    const buyActionKey = modernEconomy ? key(item.buyActionKey, sfCopyPath(["",".buyActionKey"],[sfCopyParameter(label)])) : null
    const sellActionKey = modernEconomy ? key(item.sellActionKey, sfCopyPath(["",".sellActionKey"],[sfCopyParameter(label)])) : null
    requireRef(buyActionKey, actionKeys, new SfProjectCopyText("/source_7862aca6e1e51f4699e448ed",'vendor buy Action')); requireRef(sellActionKey, actionKeys, new SfProjectCopyText("/source_ed379d8f68730cd15a518901",'vendor sell Action'))
    return {
      key: key(item.key, sfCopyPath(["",".key"],[sfCopyParameter(label)])), title: String(item.title), actorKey, locationKey, factionKey,
      buyPriceMultiplierBasisPoints, sellPriceMultiplierBasisPoints,
      buyCategories, sellCategories,
      inventoryEntries: inventoryRows.map(entry => ({
        itemKey: String(entry.itemKey), stockPolicy: entry.stockPolicy as 'unlimited' | 'limited',
        initialQuantity: entry.initialQuantity == null ? null : Number(entry.initialQuantity),
      })),
      availabilityConditionKeys, buyActionKey, sellActionKey,
    }
  })
  const performTransactionEffects = effects.filter(effect => effect.operation === 'perform-transaction')
  if (modernEconomy) {
    const ownedActionKeys: string[] = []
    const ownedEffectKeys: string[] = []
    normalizedVendors.forEach(vendor => {
      for (const transactionKind of ['buy', 'sell'] as const) {
        const actionKey = transactionKind === 'buy' ? vendor.buyActionKey : vendor.sellActionKey
        const action = actionRows.find(candidate => candidate.key === actionKey) ?? fail(((sfDetailP0438,sfDetailP132)=>new SfProjectCopyText("/source_9396d9b206b2169dea1ba7eb",`商店交易Action不存在:${sfDetailP0438}:${sfDetailP132}`,{p0:sfDetailP0438,p1:sfDetailP132}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind)))
        const successEffectKeys = strings(action.successEffectKeys, ((sfDetailP0439,sfDetailP133)=>new SfProjectCopyText("/source_25d301f49ca5682550458989",`vendor ${sfDetailP0439} ${sfDetailP133} success effects`,{p0:sfDetailP0439,p1:sfDetailP133}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind)))
        const markers = successEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
          .filter(effect => effect.operation === 'perform-transaction')
        if (action.category !== transactionKind || action.actorScope !== 'player' || action.targetScope !== 'vendor'
          || strings(action.costEffectKeys, ((sfDetailP0440,sfDetailP134)=>new SfProjectCopyText("/source_25e597b44673492a60e72caa",`vendor ${sfDetailP0440} ${sfDetailP134} costs`,{p0:sfDetailP0440,p1:sfDetailP134}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind))).length
          || strings(action.failureEffectKeys, ((sfDetailP0441,sfDetailP135)=>new SfProjectCopyText("/source_04c5a20cf67e6a423cf1d3b2",`vendor ${sfDetailP0441} ${sfDetailP135} failures`,{p0:sfDetailP0441,p1:sfDetailP135}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind))).length
          || successEffectKeys.length !== (Number(actions.version) >= 20 && transactionKind === 'buy' ? 2 : 1) || markers.length !== 1 || successEffectKeys[0] !== markers[0].key || Number(action.timeCostMinutes) !== 0
          || action.confirmationPolicy !== 'never' || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) {
          fail(((sfDetailP0442,sfDetailP136)=>new SfProjectCopyText("/source_2041158a4fde9dfe4143e33b",`商店交易Action合同无效:${sfDetailP0442}:${sfDetailP136}`,{p0:sfDetailP0442,p1:sfDetailP136}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind)))
        }
        requireSameKeys(strings(action.locationKeys, ((sfDetailP0444,sfDetailP138)=>new SfProjectCopyText("/source_ac31e5ef05b88d5867ca98a8",`vendor ${sfDetailP0444} ${sfDetailP138} locations`,{p0:sfDetailP0444,p1:sfDetailP138}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind))), [vendor.locationKey], ((sfDetailP0443,sfDetailP137)=>new SfProjectCopyText("/source_32fe0bbb6356c67412a78c91",`vendor ${sfDetailP0443} ${sfDetailP137}地点`,{p0:sfDetailP0443,p1:sfDetailP137}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind)))
        requireSameKeys(strings(action.requirementConditionKeys, ((sfDetailP0446,sfDetailP140)=>new SfProjectCopyText("/source_e42706379f68d628ca52bf16",`vendor ${sfDetailP0446} ${sfDetailP140} conditions`,{p0:sfDetailP0446,p1:sfDetailP140}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind))), vendor.availabilityConditionKeys, ((sfDetailP0445,sfDetailP139)=>new SfProjectCopyText("/source_84a7bdb4238c3683ea9a01cc",`vendor ${sfDetailP0445} ${sfDetailP139}条件`,{p0:sfDetailP0445,p1:sfDetailP139}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind)))
        const marker = row(markers[0].payload, ((sfDetailP0447,sfDetailP141)=>new SfProjectCopyText("/source_ab275287779e2561c1821346",`vendor ${sfDetailP0447} ${sfDetailP141} marker`,{p0:sfDetailP0447,p1:sfDetailP141}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind)))
        exact(marker, ['kind', 'vendorKey'], ((sfDetailP0448,sfDetailP142)=>new SfProjectCopyText("/source_ab275287779e2561c1821346",`vendor ${sfDetailP0448} ${sfDetailP142} marker`,{p0:sfDetailP0448,p1:sfDetailP142}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind)))
        if (marker.kind !== transactionKind || marker.vendorKey !== vendor.key) fail(((sfDetailP0449,sfDetailP143)=>new SfProjectCopyText("/source_4733a87c3c306f3bcb988e15",`商店交易Effect与Vendor不一致:${sfDetailP0449}:${sfDetailP143}`,{p0:sfDetailP0449,p1:sfDetailP143}))(sfCopyParameter(vendor.key),sfCopyParameter(transactionKind)))
        if (Number(actions.version) >= 20 && transactionKind === 'buy') {
          const proof = effects.find(effect => effect.key === successEffectKeys[1])!
          if (proof.operation !== 'prove-purchase' || proof.key !== `effect.fulfillment.purchase.${vendor.key}`
            || canonicalProductProductionJsonV2(proof.payload) !== canonicalProductProductionJsonV2({ vendorKey: vendor.key })) fail(new SfProjectCopyText("/source_1945a69f410b78d25e6e1dfb",'购买证明必须绑定本商店交易'))
        }
        ownedActionKeys.push(String(actionKey))
        ownedEffectKeys.push(String(markers[0].key))
      }
    })
    if (new Set(ownedActionKeys).size !== ownedActionKeys.length) fail(new SfProjectCopyText("/source_6086882da25ba7ff0a6b9e96",'同一交易Action不能属于多个商店或交易方向'))
    requireSameKeys(ownedActionKeys, actionRows.filter(action => action.category === 'buy' || action.category === 'sell').map(action => String(action.key)), new SfProjectCopyText("/source_44771a2cdc019290c2d8909b",'商店交易Action覆盖'))
    requireSameKeys(ownedEffectKeys, performTransactionEffects.map(effect => String(effect.key)), new SfProjectCopyText("/source_8e8dabc920be532edaeb2ca2",'商店交易Effect覆盖'))
    performTransactionEffects.forEach(effect => {
      const owners = actionRows.filter(action => [
        ...strings(action.costEffectKeys, ((sfDetailP0450)=>new SfProjectCopyText("/source_fc51ffa40a29a2c840446bbf",`action ${sfDetailP0450} cost effects`,{p0:sfDetailP0450}))(sfCopyParameter(String(action.key)))),
        ...strings(action.successEffectKeys, ((sfDetailP0451)=>new SfProjectCopyText("/source_4952e38489b2e3134810ef2c",`action ${sfDetailP0451} success effects`,{p0:sfDetailP0451}))(sfCopyParameter(String(action.key)))),
        ...strings(action.failureEffectKeys, ((sfDetailP0452)=>new SfProjectCopyText("/source_1e4fdff0a38b280fad8a3fe4",`action ${sfDetailP0452} failure effects`,{p0:sfDetailP0452}))(sfCopyParameter(String(action.key)))),
      ].includes(String(effect.key)))
      if (owners.length !== 1) fail(((sfDetailP0453)=>new SfProjectCopyText("/source_d3f3a0feac27289b19db9344",`perform-transaction Effect必须且只能属于一个交易Action:${sfDetailP0453}`,{p0:sfDetailP0453}))(sfCopyParameter(String(effect.key))))
    })
  } else if (performTransactionEffects.length) fail(new SfProjectCopyText("/source_0f8014b7f00beff64bb8cb7a",'旧Economy模块不能包含正式交易Effect'))
  const purchaseProofs = effects.filter(effect => effect.operation === 'prove-purchase')
  if (Number(actions.version) < 20 && purchaseProofs.length) fail(new SfProjectCopyText("/source_d9b6ea5838392b733b7b37ed",'旧Action不能携带购买证明'))
  if (Number(actions.version) >= 20) {
    requireSameKeys(purchaseProofs.map(effect => String(effect.key)), normalizedVendors.map(vendor => `effect.fulfillment.purchase.${vendor.key}`), new SfProjectCopyText("/source_e64df18069293ea1dd0bb113",'购买证明覆盖'))
    purchaseProofs.forEach(effect => {
      const owners = actionRows.filter(action => [...strings(action.costEffectKeys, new SfProjectCopyText("/source_c04eb9878e4c8e2fbef5c53e",'purchase costs')), ...strings(action.successEffectKeys, new SfProjectCopyText("/source_3a1488649eb41b0f9cce9b31",'purchase success')), ...strings(action.failureEffectKeys, new SfProjectCopyText("/source_2bd3b7dd107d28c35328daa3",'purchase failure'))].includes(String(effect.key)))
      if (owners.length !== 1 || owners[0].category !== 'buy' || rewardContracts.some(reward => strings(reward.effectKeys, new SfProjectCopyText("/source_e78a0ee87448bc8414842221",'purchase reward')).includes(String(effect.key)))) fail(new SfProjectCopyText("/source_438f134fb743cd009bc3874d",'购买证明只能归属一个实际购买操作'))
    })
    if (effects.some(effect => effect.operation === 'set-world-flag' && String(row(effect.payload, new SfProjectCopyText("/source_c080d867114ec5ffc6eb7172",'purchase flag')).flagKey).startsWith('flag.fulfillment.purchase.'))) fail(new SfProjectCopyText("/source_f8ef08275b41dced72b1ca42",'不能以任意标志伪造购买证明'))
  }
  const normalizedEconomy: TextOpenWorldParsedModulesV1['economy'] = {
    version: 2, sourceVersion: modernEconomy ? 2 : 1,
    currency: { key: 'currency', label: String(currency.label) },
    rules: { maximumTransactionQuantity, maximumTransactionTotal },
    vendors: normalizedVendors,
  }
  actorRows.forEach((item, index) => requireRefs(strings(item.serviceKeys, `actors.actors[${index}].serviceKeys`), vendorKeys, new SfProjectCopyText("/source_977f23b09c96b25f5ea1fde6",'actor service')))
  if (!legacyActorModule) {
    normalizedVendors.forEach(vendor => {
      const owners = actorRows.filter(actor => strings(actor.serviceKeys, ((sfDetailP0454)=>new SfProjectCopyText("/source_ba301f486a2fce9aff74e38c",`actor ${sfDetailP0454} serviceKeys`,{p0:sfDetailP0454}))(sfCopyParameter(String(actor.key)))).includes(String(vendor.key)))
      if (owners.length !== 1 || owners[0].key !== vendor.actorKey) fail(((sfDetailP0455)=>new SfProjectCopyText("/source_ff6b227ec5bac6323c1d4055",`vendor必须由actorKey对应角色唯一持有:${sfDetailP0455}`,{p0:sfDetailP0455}))(sfCopyParameter(String(vendor.key))))
    })
  }
  if (actorLifecycleModule) {
    serviceContinuityRows.forEach((item, index) => {
      const label = `actors.serviceContinuity[${index}]`
      const ownerActorKey = key(item.ownerActorKey, sfCopyPath(["",".ownerActorKey"],[sfCopyParameter(label)]))
      const serviceKey = key(item.serviceKey, sfCopyPath(["",".serviceKey"],[sfCopyParameter(label)]))
      const owner = actorRows.find(actor => actor.key === ownerActorKey) ?? fail(((sfDetailP0456)=>new SfProjectCopyText("/source_3af9c2b486bb7443be4722f8",`${sfDetailP0456} ownerActorKey不存在`,{p0:sfDetailP0456}))(sfCopyParameter(label)))
      const service = normalizedVendors.find(vendor => vendor.key === serviceKey) ?? fail(((sfDetailP0457)=>new SfProjectCopyText("/source_87e93e76c309b5adc1bb9554",`${sfDetailP0457} serviceKey不存在`,{p0:sfDetailP0457}))(sfCopyParameter(label)))
      if (service.actorKey !== ownerActorKey || !strings(owner.serviceKeys, ((sfDetailP0458)=>new SfProjectCopyText("/source_ba301f486a2fce9aff74e38c",`actor ${sfDetailP0458} serviceKeys`,{p0:sfDetailP0458}))(sfCopyParameter(ownerActorKey))).includes(serviceKey)) fail(((sfDetailP0459)=>new SfProjectCopyText("/source_895c36ab10a8742c819537ad",`${sfDetailP0459}服务所有权不一致`,{p0:sfDetailP0459}))(sfCopyParameter(label)))
      const policy = enumValue(item.policy, ['replace-on-owner-death', 'disappear-on-owner-death'], sfCopyPath(["",".policy"],[sfCopyParameter(label)]))
      const replacementActorKey = nullableKey(item.replacementActorKey, sfCopyPath(["",".replacementActorKey"],[sfCopyParameter(label)]))
      const replacementServiceKey = nullableKey(item.replacementServiceKey, sfCopyPath(["",".replacementServiceKey"],[sfCopyParameter(label)]))
      if (policy === 'disappear-on-owner-death') {
        if (replacementActorKey != null || replacementServiceKey != null) fail(((sfDetailP0460)=>new SfProjectCopyText("/source_d6421348812dc0e7ecc3364c",`${sfDetailP0460}消失策略不能配置替代者`,{p0:sfDetailP0460}))(sfCopyParameter(label)))
        return
      }
      if (replacementActorKey == null || replacementServiceKey == null) fail(((sfDetailP0461)=>new SfProjectCopyText("/source_f821f5c33201e0c39c34685b",`${sfDetailP0461}接管策略必须配置替代角色和服务`,{p0:sfDetailP0461}))(sfCopyParameter(label)))
      if (replacementActorKey === ownerActorKey || replacementServiceKey === serviceKey) fail(((sfDetailP0462)=>new SfProjectCopyText("/source_08eea3711a7a245f4e2b36ef",`${sfDetailP0462}替代关系不能指回原角色或原服务`,{p0:sfDetailP0462}))(sfCopyParameter(label)))
      const replacementActor = actorRows.find(actor => actor.key === replacementActorKey) ?? fail(((sfDetailP0463)=>new SfProjectCopyText("/source_56b808e8bb12260e89cb57a0",`${sfDetailP0463} replacementActorKey不存在`,{p0:sfDetailP0463}))(sfCopyParameter(label)))
      const replacementService = normalizedVendors.find(vendor => vendor.key === replacementServiceKey) ?? fail(((sfDetailP0464)=>new SfProjectCopyText("/source_8c3c88854968b3b28718aa08",`${sfDetailP0464} replacementServiceKey不存在`,{p0:sfDetailP0464}))(sfCopyParameter(label)))
      if (replacementService.actorKey !== replacementActorKey || !strings(replacementActor.serviceKeys, ((sfDetailP0465)=>new SfProjectCopyText("/source_ba301f486a2fce9aff74e38c",`actor ${sfDetailP0465} serviceKeys`,{p0:sfDetailP0465}))(sfCopyParameter(replacementActorKey))).includes(replacementServiceKey)) fail(((sfDetailP0466)=>new SfProjectCopyText("/source_6333adfe5e19513a5f0dcc44",`${sfDetailP0466}替代服务所有权不一致`,{p0:sfDetailP0466}))(sfCopyParameter(label)))
    })
    const ownedServiceKeys = actorRows.flatMap(actor => strings(actor.serviceKeys, ((sfDetailP0467)=>new SfProjectCopyText("/source_ba301f486a2fce9aff74e38c",`actor ${sfDetailP0467} serviceKeys`,{p0:sfDetailP0467}))(sfCopyParameter(String(actor.key))))).sort()
    requireSameKeys(serviceContinuityRows.map(item => String(item.serviceKey)), ownedServiceKeys, new SfProjectCopyText("/source_1cf1171f8aba743deebfd765",'Actor服务连续性规则覆盖'))
    const replacementServiceKeys = serviceContinuityRows.flatMap(item => item.policy === 'replace-on-owner-death' ? [String(item.replacementServiceKey)] : [])
    if (new Set(replacementServiceKeys).size !== replacementServiceKeys.length) fail(new SfProjectCopyText("/source_c451429b3743d1c584a9da32",'同一替代服务不能接管多个原服务'))
    const replacementTargets = new Set(replacementServiceKeys)
    serviceContinuityRows.filter(item => replacementTargets.has(String(item.serviceKey)) && item.policy === 'replace-on-owner-death')
      .forEach(item => fail(((sfDetailP0468)=>new SfProjectCopyText("/source_ff60faae45385610195d4055",`首版不允许服务替代链:${sfDetailP0468}`,{p0:sfDetailP0468}))(sfCopyParameter(String(item.serviceKey)))))
  }

  const relationships = versioned(packageValue, 'relationships', [1, 2, 3])
  const modernRelationships = Number(relationships.version) >= 2
  const crimeRelationships = Number(relationships.version) >= 3
  exact(relationships, crimeRelationships
    ? ['version', 'morality', 'factionAffinity', 'attitude', 'storyModifiers', 'unaffiliatedMoralityMultiplier', 'factionMorality', 'attitudeBands', 'crimeActions']
    : modernRelationships
      ? ['version', 'morality', 'factionAffinity', 'attitude', 'storyModifiers', 'unaffiliatedMoralityMultiplier', 'factionMorality', 'attitudeBands']
      : ['version', 'morality', 'factionAffinity', 'attitude', 'storyModifiers'], 'relationships')
  for (const field of ['morality', 'factionAffinity']) { const meter = row(relationships[field], `relationships.${field}`); exact(meter, ['minimum', 'maximum', 'initial'], `relationships.${field}`); const minimum = numberValue(meter.minimum, sfCopyPath(["",".minimum"],[sfCopyParameter(field)]), -10_000, 10_000); const maximum = numberValue(meter.maximum, sfCopyPath(["",".maximum"],[sfCopyParameter(field)]), -10_000, 10_000); const initial = numberValue(meter.initial, sfCopyPath(["",".initial"],[sfCopyParameter(field)]), -10_000, 10_000); if (minimum >= maximum || initial < minimum || initial > maximum) fail(((sfDetailP0469)=>new SfProjectCopyText("/source_eda6029adce0db2f0e5b0b79",`${sfDetailP0469}范围无效`,{p0:sfDetailP0469}))(sfCopyParameter(field))) }
  const attitude = row(relationships.attitude, 'relationships.attitude'); exact(attitude, ['badMaximum', 'goodMinimum', 'moralityWeight', 'factionWeight', 'explicitStoryModifierCap'], 'relationships.attitude'); const bad = numberValue(attitude.badMaximum, 'attitude.badMaximum', -10_000, 10_000); const good = numberValue(attitude.goodMinimum, 'attitude.goodMinimum', -10_000, 10_000); const mw = numberValue(attitude.moralityWeight, 'attitude.moralityWeight', 0, 1); const fw = numberValue(attitude.factionWeight, 'attitude.factionWeight', 0, 1); if (bad >= good || Math.abs(mw + fw - 1) > 0.000001) fail(new SfProjectCopyText("/source_47dbef8e29c04e8ad5239289",'attitude阈值或权重无效')); numberValue(attitude.explicitStoryModifierCap, 'attitude.explicitStoryModifierCap', 0, 10_000)
  const storyModifiers = catalog(relationships.storyModifiers, 'relationships.storyModifiers', ['key', 'actorKey', 'value', 'sourceQuestKey']); keysOf(storyModifiers, 'relationships.storyModifiers'); storyModifiers.forEach((item, index) => { requireRef(key(item.actorKey, `relationships.storyModifiers[${index}].actorKey`), actorKeys, new SfProjectCopyText("/source_b029024e5700d43f7542774f",'story modifier actor')); numberValue(item.value, `relationships.storyModifiers[${index}].value`, -10_000, 10_000); requireRef(key(item.sourceQuestKey, `relationships.storyModifiers[${index}].sourceQuestKey`), questKeys, new SfProjectCopyText("/source_50cb936a9c7ca86ade775031",'story modifier quest')) })
  const unaffiliatedMoralityMultiplier = modernRelationships
    ? numberValue(relationships.unaffiliatedMoralityMultiplier, 'relationships.unaffiliatedMoralityMultiplier', -1, 1)
    : 1
  if (![-1, 0, 1].includes(unaffiliatedMoralityMultiplier)) fail(new SfProjectCopyText("/source_d5522af9606e93c95db473e0",'unaffiliatedMoralityMultiplier只能是-1、0或1'))
  const factionMorality = modernRelationships
    ? catalog(relationships.factionMorality, 'relationships.factionMorality', ['factionKey', 'moralityMultiplier'])
    : factions.map(faction => ({ factionKey: faction.key, moralityMultiplier: 1 }))
  factionMorality.forEach((item, index) => {
    requireRef(key(item.factionKey, `relationships.factionMorality[${index}].factionKey`), factionKeys, new SfProjectCopyText("/source_8eda0343426fe135f31d4da4",'faction morality'))
    const multiplier = numberValue(item.moralityMultiplier, `relationships.factionMorality[${index}].moralityMultiplier`, -1, 1)
    if (![-1, 0, 1].includes(multiplier)) fail(((sfDetailP0470)=>new SfProjectCopyText("/source_217422e53b84ac04074311e0",`relationships.factionMorality[${sfDetailP0470}].moralityMultiplier只能是-1、0或1`,{p0:sfDetailP0470}))(sfCopyParameter(index)))
  })
  requireSameKeys(factionMorality.map(item => String(item.factionKey)), [...factionKeys], new SfProjectCopyText("/source_d256d38d3e5b686780f1a1b2",'阵营道德解释覆盖'))
  const attitudeBands = modernRelationships
    ? catalog(relationships.attitudeBands, 'relationships.attitudeBands', ['attitude', 'label', 'greetingTone', 'buyPriceMultiplier', 'sellPriceMultiplier', 'optionalInteractionPolicy'])
    : [
        { attitude: 'bad', label: '差', greetingTone: '冷淡而克制', buyPriceMultiplier: 1.15, sellPriceMultiplier: 0.85, optionalInteractionPolicy: 'may-refuse' },
        { attitude: 'neutral', label: '一般', greetingTone: '礼貌而保留', buyPriceMultiplier: 1, sellPriceMultiplier: 1, optionalInteractionPolicy: 'available' },
        { attitude: 'good', label: '好', greetingTone: '友善且愿意帮助', buyPriceMultiplier: 0.9, sellPriceMultiplier: 1.1, optionalInteractionPolicy: 'available' },
      ]
  attitudeBands.forEach((item, index) => {
    enumValue(item.attitude, ['bad', 'neutral', 'good'], `relationships.attitudeBands[${index}].attitude`)
    text(item.label, `relationships.attitudeBands[${index}].label`, 100); text(item.greetingTone, `relationships.attitudeBands[${index}].greetingTone`, 500)
    numberValue(item.buyPriceMultiplier, `relationships.attitudeBands[${index}].buyPriceMultiplier`, 0.01, 100)
    numberValue(item.sellPriceMultiplier, `relationships.attitudeBands[${index}].sellPriceMultiplier`, 0.01, 100)
    enumValue(item.optionalInteractionPolicy, ['available', 'may-refuse'], `relationships.attitudeBands[${index}].optionalInteractionPolicy`)
  })
  requireSameKeys(attitudeBands.map(item => String(item.attitude)), ['bad', 'neutral', 'good'], new SfProjectCopyText("/source_aac560a0dd6f1bda470afc98",'三档态度定义覆盖'))
  if (modernEconomy) {
    const roundedPrice = (baseValue: number, vendorBasisPoints: number, relationshipMultiplier: number, rounding: 'ceil' | 'floor') => {
      const relationshipBasisPoints = Math.round(relationshipMultiplier * 10_000)
      const numerator = BigInt(baseValue) * BigInt(vendorBasisPoints) * BigInt(relationshipBasisPoints)
      const denominator = 100_000_000n
      const result = rounding === 'ceil' ? (numerator + denominator - 1n) / denominator : numerator / denominator
      const positive = baseValue > 0 && result < 1n ? 1n : result
      if (positive > BigInt(maximumTransactionTotal)) fail(new SfProjectCopyText("/source_c65bb4e24cf0c23cbf7070f5",'商店单价超过单次交易总额上限'))
      return Number(positive)
    }
    normalizedVendors.forEach(vendor => {
      const offeredKeys = new Set(vendor.inventoryEntries.map(entry => entry.itemKey))
      itemRows.filter(item => (offeredKeys.has(String(item.key)) || vendor.sellCategories.includes(item.kind as never)) && item.sellable && vendor.sellCategories.includes(item.kind as never)).forEach(item => {
        attitudeBands.forEach(band => {
          const buyPrice = roundedPrice(Number(item.baseValue), vendor.buyPriceMultiplierBasisPoints, Number(band.buyPriceMultiplier), 'ceil')
          const sellPrice = roundedPrice(Number(item.baseValue), vendor.sellPriceMultiplierBasisPoints, Number(band.sellPriceMultiplier), 'floor')
          if (sellPrice > buyPrice) fail(((sfDetailP0471,sfDetailP144,sfDetailP26)=>new SfProjectCopyText("/source_fa6dafb0080a289bceab4171",`商店关系价格会形成无风险套利:${sfDetailP0471}:${sfDetailP144}:${sfDetailP26}`,{p0:sfDetailP0471,p1:sfDetailP144,p2:sfDetailP26}))(sfCopyParameter(vendor.key),sfCopyParameter(String(item.key)),sfCopyParameter(String(band.attitude))))
        })
      })
    })
  }
  const crimeActions = crimeRelationships
    ? catalog(relationships.crimeActions, 'relationships.crimeActions', [
        'key', 'actionKey', 'kind', 'targetActorKey', 'locationKey', 'successConditionKeys',
        'witnessActorKeysOnSuccess', 'witnessActorKeysOnFailure', 'witnessedEffectKeys', 'failureMessage',
      ])
    : []
  keysOf(crimeActions, 'relationships.crimeActions')
  crimeActions.forEach((item, index) => {
    const label = `relationships.crimeActions[${index}]`
    requireRef(key(item.actionKey, sfCopyPath(["",".actionKey"],[sfCopyParameter(label)])), actionKeys, new SfProjectCopyText("/source_ca1ab5a0750d3570c4a85eca",'crime Action'))
    enumValue(item.kind, ['steal', 'deceive', 'crime'], sfCopyPath(["",".kind"],[sfCopyParameter(label)]))
    requireRef(key(item.targetActorKey, sfCopyPath(["",".targetActorKey"],[sfCopyParameter(label)])), actorKeys, new SfProjectCopyText("/source_e22e2afca09084b0cc26cd1d",'crime target Actor'))
    requireRef(key(item.locationKey, sfCopyPath(["",".locationKey"],[sfCopyParameter(label)])), locationKeys, new SfProjectCopyText("/source_8b18a11af09c9d8fc111e21a",'crime location'))
    requireRefs(strings(item.successConditionKeys, sfCopyPath(["",".successConditionKeys"],[sfCopyParameter(label)])), conditionKeys, new SfProjectCopyText("/source_6313b757102793e14f43526b",'crime success condition'))
    requireRefs(strings(item.witnessActorKeysOnSuccess, sfCopyPath(["",".witnessActorKeysOnSuccess"],[sfCopyParameter(label)])), actorKeys, new SfProjectCopyText("/source_150dcee256f359652acb03c6",'crime success witness'))
    requireRefs(strings(item.witnessActorKeysOnFailure, sfCopyPath(["",".witnessActorKeysOnFailure"],[sfCopyParameter(label)])), actorKeys, new SfProjectCopyText("/source_da73a35b6d569a28875e68a7",'crime failure witness'))
    requireRefs(strings(item.witnessedEffectKeys, sfCopyPath(["",".witnessedEffectKeys"],[sfCopyParameter(label)])), effectKeys, new SfProjectCopyText("/source_c27baee2298478101a60d0cd",'crime witnessed Effect'))
    text(item.failureMessage, sfCopyPath(["",".failureMessage"],[sfCopyParameter(label)]), 2_000)
  })
  if (canonicalProductProductionJsonV2({ morality: relationships.morality, factionAffinity: relationships.factionAffinity, attitude: relationships.attitude })
    !== canonicalProductProductionJsonV2({ morality: packageValue.calibration.relationships.morality, factionAffinity: packageValue.calibration.relationships.factionAffinity, attitude: packageValue.calibration.relationships.attitude })) {
    fail(new SfProjectCopyText("/source_0232ea1346e23de0abf6343f",'relationships模块与根calibration不一致'))
  }

  const timeWeather = versioned(packageValue, 'time-weather', [1, 2])
  const modernTimeWeather = Number(timeWeather.version) >= 2
  exact(timeWeather, modernTimeWeather
    ? ['version', 'initialWorldMinute', 'minutesPerDay', 'weatherUpdateIntervalMinutes', 'timePeriods', 'weather', 'regionWeatherTables']
    : ['version', 'initialWorldMinute', 'minutesPerDay', 'timePeriods', 'weather', 'regionWeatherTables'], 'time-weather')
  const minutesPerDay = int(timeWeather.minutesPerDay, 'time-weather.minutesPerDay', 60, 100_000)
  int(timeWeather.initialWorldMinute, 'time-weather.initialWorldMinute', 0, 1_000_000_000)
  const weatherUpdateIntervalMinutes = modernTimeWeather
    ? int(timeWeather.weatherUpdateIntervalMinutes, 'time-weather.weatherUpdateIntervalMinutes', 1, 1_000_000)
    : minutesPerDay
  if (timeWeatherActionModule && !modernTimeWeather) fail(new SfProjectCopyText("/source_ec63d8ffc23a524c3b344963",'Action v5必须搭配TimeWeather v2'))
  const periods = catalog(timeWeather.timePeriods, 'time-weather.timePeriods', ['key', 'label', 'startMinute', 'endMinute']); const weather = catalog(timeWeather.weather, 'time-weather.weather', ['key', 'label', 'description']); const weatherTables = catalog(timeWeather.regionWeatherTables, 'time-weather.regionWeatherTables', ['regionKey', 'entries']); const periodKeys = keysOf(periods, 'time-weather.timePeriods'); const weatherKeys = keysOf(weather, 'time-weather.weather')
  periods.forEach((item, index) => { text(item.label, `time-weather.timePeriods[${index}].label`, 100); const start = int(item.startMinute, `time-weather.timePeriods[${index}].startMinute`, 0, minutesPerDay - 1); const end = int(item.endMinute, `time-weather.timePeriods[${index}].endMinute`, 1, minutesPerDay); if (start >= end) fail(new SfProjectCopyText("/source_5f00a5bb52c5f5c1ba01aeae",'time period start必须小于end')) })
  const orderedPeriods = [...periods].sort((left, right) => Number(left.startMinute) - Number(right.startMinute))
  if (!orderedPeriods.length || orderedPeriods[0].startMinute !== 0 || orderedPeriods[orderedPeriods.length - 1].endMinute !== minutesPerDay
    || orderedPeriods.some((item, index) => index > 0 && item.startMinute !== orderedPeriods[index - 1].endMinute)) {
    fail(new SfProjectCopyText("/source_d2089795f20cd0d1e785eda0",'timePeriods必须无重叠无空洞覆盖完整一天'))
  }
  weather.forEach((item, index) => { text(item.label, `time-weather.weather[${index}].label`, 100); text(item.description, `time-weather.weather[${index}].description`) })
  if (modernTimeWeather && weather.length < 2) fail(new SfProjectCopyText("/source_af80c3fa83e7023f42a33ed9",'TimeWeather v2至少需要两种天气'))
  if (modernTimeWeather && weatherTables.length > 128) fail(new SfProjectCopyText("/source_bad777fd534ffa6600b47a0f",'TimeWeather v2最多支持128个地区的原子天气结算'))
  const weatherRegionKeys = weatherTables.map((item, index) => key(item.regionKey, `time-weather.regionWeatherTables[${index}].regionKey`)); if (new Set(weatherRegionKeys).size !== weatherRegionKeys.length) fail(new SfProjectCopyText("/source_4cf7321b1407d381489397f4",'regionWeatherTables.regionKey重复')); requireRefs(weatherRegionKeys, regionKeys, new SfProjectCopyText("/source_0f8cee1c4db5b4e616de1caf",'weather region')); weatherTables.forEach((item, index) => { const entries = array(item.entries, `time-weather.regionWeatherTables[${index}].entries`, modernTimeWeather ? 128 : 20_000); if (!entries.length) fail(new SfProjectCopyText("/source_f65668e49fd85e25a3977cc3",'weather table不能为空')); const entryWeatherKeys: string[] = []; let totalWeight = 0; entries.forEach((entry, entryIndex) => { const parsed = row(entry, ((sfDetailP0472)=>new SfProjectCopyText("/source_c60e8d6cd185717dfb0d0507",`weather entries[${sfDetailP0472}]`,{p0:sfDetailP0472}))(sfCopyParameter(entryIndex))); exact(parsed, ['weatherKey', 'weight'], new SfProjectCopyText("/source_b362a2b67045878d327b536a",'weather entry')); const weatherKey = key(parsed.weatherKey, 'weatherKey'); requireRef(weatherKey, weatherKeys, 'weather'); entryWeatherKeys.push(weatherKey); const weight = modernTimeWeather ? int(parsed.weight, new SfProjectCopyText("/source_effb8d003a2f3f991cd6a093",'weather weight'), 1, 1_000_000) : numberValue(parsed.weight, new SfProjectCopyText("/source_effb8d003a2f3f991cd6a093",'weather weight'), 0.000001, 1_000_000); totalWeight += weight }); if (new Set(entryWeatherKeys).size !== entryWeatherKeys.length) fail(((sfDetailP0473)=>new SfProjectCopyText("/source_d84af6c442a42c7d0e3b41e5",`weather table天气重复:${sfDetailP0473}`,{p0:sfDetailP0473}))(sfCopyParameter(String(item.regionKey)))); if (modernTimeWeather && (!Number.isSafeInteger(totalWeight) || totalWeight > 1_000_000_000)) fail(((sfDetailP0474)=>new SfProjectCopyText("/source_dd050e0c93fd1cb3a23ca78b",`weather table总权重越界:${sfDetailP0474}`,{p0:sfDetailP0474}))(sfCopyParameter(String(item.regionKey)))) })
  requireSameKeys(weatherRegionKeys, [...regionKeys], new SfProjectCopyText("/source_6e2534ac5973b714ea7d20ea",'region weather tables'))
  schedules.forEach((item, index) => {
    const actor = actorRows.find(candidate => candidate.key === item.actorKey)!
    const actorServiceKeys = new Set(strings(actor.serviceKeys, ((sfDetailP0475)=>new SfProjectCopyText("/source_ba301f486a2fce9aff74e38c",`actor ${sfDetailP0475} serviceKeys`,{p0:sfDetailP0475}))(sfCopyParameter(String(actor.key)))))
    const entries = array(item.entries, `actors.schedules[${index}].entries`)
    entries.forEach((entry, entryIndex) => {
      const parsed = row(entry, new SfProjectCopyText("/source_7c166ec1605bf59a4aac936b",'schedule entry'))
      requireRef(key(parsed.timePeriodKey, `actors.schedules[${index}].entries[${entryIndex}].timePeriodKey`), periodKeys, new SfProjectCopyText("/source_e107ace378aa1d9149120494",'schedule time period'))
      const locationKey = key(parsed.locationKey, `actors.schedules[${index}].entries[${entryIndex}].locationKey`)
      strings(parsed.availableServiceKeys, `actors.schedules[${index}].entries[${entryIndex}].availableServiceKeys`).forEach(serviceKey => {
        if (!actorServiceKeys.has(serviceKey)) fail(((sfDetailP0476,sfDetailP145)=>new SfProjectCopyText("/source_c89b7ad63325043b0b9ef6f7",`日程开放了不属于角色的服务:${sfDetailP0476}:${sfDetailP145}`,{p0:sfDetailP0476,p1:sfDetailP145}))(sfCopyParameter(String(actor.key)),sfCopyParameter(serviceKey)))
        if (normalizedVendors.find(vendor => vendor.key === serviceKey)?.locationKey !== locationKey) fail(((sfDetailP0477)=>new SfProjectCopyText("/source_ca3d2199d92da41e2063300c",`日程服务地点与vendor地点不一致:${sfDetailP0477}`,{p0:sfDetailP0477}))(sfCopyParameter(serviceKey)))
      })
    })
    if (!legacyActorModule) requireSameKeys(entries.map(entry => String(row(entry, new SfProjectCopyText("/source_7c166ec1605bf59a4aac936b",'schedule entry')).timePeriodKey)), [...periodKeys], ((sfDetailP0478)=>new SfProjectCopyText("/source_06e6ea1112e9218d6baa5357",`schedule ${sfDetailP0478} time period coverage`,{p0:sfDetailP0478}))(sfCopyParameter(String(item.key))))
  })

  const director = versioned(packageValue, 'director', [1, 2, 3])
  const legacyDirector = director.version === 1
  exact(director, legacyDirector
    ? ['version', 'rules', 'decks', 'templates', 'randomEvents']
    : ['version', 'rules', 'decks', 'templates', 'randomEvents', 'regionRules'], 'director')
  const rawDirectorRules = row(director.rules, 'director.rules')
  exact(rawDirectorRules, legacyDirector
    ? ['globalMaximumRevealed', 'globalMaximumActive', 'maximumQuestInstances', 'highIntensityStreakLimit']
    : ['globalMaximumRevealed', 'globalMaximumActive', 'maximumQuestInstances', 'highIntensityStreakLimit', 'historyLimit', 'maximumSettlementIntervals', 'systemActionKey'], 'director.rules')
  const baseDirectorRules = {
    globalMaximumRevealed: int(rawDirectorRules.globalMaximumRevealed, 'director.rules.globalMaximumRevealed', 1, 1_000),
    globalMaximumActive: int(rawDirectorRules.globalMaximumActive, 'director.rules.globalMaximumActive', 1, 1_000),
    maximumQuestInstances: int(rawDirectorRules.maximumQuestInstances, 'director.rules.maximumQuestInstances', 1, 10_000),
    highIntensityStreakLimit: int(rawDirectorRules.highIntensityStreakLimit, 'director.rules.highIntensityStreakLimit', 1, 20),
  }
  if (baseDirectorRules.globalMaximumActive > baseDirectorRules.globalMaximumRevealed) fail(new SfProjectCopyText("/source_a5ffcc21ff355fc46d8f75e3",'director全局maximumActive不能大于maximumRevealed'))
  const directorRules = {
    ...baseDirectorRules,
    historyLimit: legacyDirector ? 128 : int(rawDirectorRules.historyLimit, 'director.rules.historyLimit', 16, 1_000),
    maximumSettlementIntervals: legacyDirector ? 128 : int(rawDirectorRules.maximumSettlementIntervals, 'director.rules.maximumSettlementIntervals', 1, 1_000),
    systemActionKey: legacyDirector ? null : nullableKey(rawDirectorRules.systemActionKey, 'director.rules.systemActionKey'),
  }
  const rawDecks = catalog(director.decks, 'director.decks', legacyDirector
    ? ['regionKey', 'questKeys', 'templateKeys', 'randomEventKeys', 'maximumRevealed', 'maximumActive', 'cooldownMinutes', 'blankWeight']
    : ['regionKey', 'questKeys', 'templateKeys', 'randomEventKeys', 'triggerKinds', 'maximumRevealed', 'maximumActive', 'cooldownMinutes', 'blankWeight'])
  const decks: TextOpenWorldParsedModulesV1['director']['decks'] = rawDecks.map((item, index) => ({
    regionKey: key(item.regionKey, `director.decks[${index}].regionKey`),
    questKeys: strings(item.questKeys, `director.decks[${index}].questKeys`),
    templateKeys: strings(item.templateKeys, `director.decks[${index}].templateKeys`),
    randomEventKeys: strings(item.randomEventKeys, `director.decks[${index}].randomEventKeys`),
    triggerKinds: legacyDirector
      ? ['arrival', 'explore', 'talk', 'rest', 'quest-complete', 'time-batch', 'activity']
      : strings(item.triggerKinds, `director.decks[${index}].triggerKinds`, 'key').map(trigger => enumValue(trigger, ['arrival', 'explore', 'talk', 'rest', 'quest-complete', 'time-batch', 'activity'], `director.decks[${index}].triggerKinds`)),
    maximumRevealed: int(item.maximumRevealed, `director.decks[${index}].maximumRevealed`, 1, 1_000),
    maximumActive: int(item.maximumActive, `director.decks[${index}].maximumActive`, 1, 1_000),
    cooldownMinutes: int(item.cooldownMinutes, `director.decks[${index}].cooldownMinutes`, 0, 1_000_000),
    blankWeight: int(item.blankWeight, `director.decks[${index}].blankWeight`, 0, 1_000_000),
  }))
  const rawTemplates = catalog(director.templates, 'director.templates', legacyDirector
    ? ['key', 'questKey', 'regionKeys', 'variantTextKeys', 'fingerprint', 'cooldownMinutes']
    : ['key', 'questKey', 'regionKeys', 'variantTextKeys', 'fingerprint', 'cooldownMinutes', 'conditionKeys', 'levelBand', 'category', 'intensity', 'weight'])
  const templates: TextOpenWorldParsedModulesV1['director']['templates'] = rawTemplates.map((item, index) => ({
    key: key(item.key, `director.templates[${index}].key`),
    questKey: key(item.questKey, `director.templates[${index}].questKey`),
    regionKeys: strings(item.regionKeys, `director.templates[${index}].regionKeys`),
    variantTextKeys: strings(item.variantTextKeys, `director.templates[${index}].variantTextKeys`),
    fingerprint: legacyDirector ? key(item.fingerprint, `director.templates[${index}].fingerprint`) : key(item.fingerprint, `director.templates[${index}].fingerprint`),
    cooldownMinutes: int(item.cooldownMinutes, `director.templates[${index}].cooldownMinutes`, 0, 1_000_000),
    conditionKeys: legacyDirector ? [] : strings(item.conditionKeys, `director.templates[${index}].conditionKeys`),
    levelBand: legacyDirector ? { minimum: 1, maximum: maximumLevel } : (() => {
      const band = row(item.levelBand, `director.templates[${index}].levelBand`); exact(band, ['minimum', 'maximum'], `director.templates[${index}].levelBand`)
      const minimum = int(band.minimum, `director.templates[${index}].levelBand.minimum`, 1, maximumLevel)
      const maximum = int(band.maximum, `director.templates[${index}].levelBand.maximum`, minimum, maximumLevel)
      return { minimum, maximum }
    })(),
    category: legacyDirector ? 'help' : enumValue(item.category, ['help', 'resource', 'exploration', 'conflict', 'mystery'], `director.templates[${index}].category`),
    intensity: legacyDirector ? 1 : int(item.intensity, `director.templates[${index}].intensity`, 1, 10),
    weight: legacyDirector ? 100 : int(item.weight, `director.templates[${index}].weight`, 1, 1_000_000),
  }))
  const locationBoundDirector = director.version === 3
  const rawRandomEvents = catalog(director.randomEvents, 'director.randomEvents', legacyDirector
    ? ['key', 'title', 'regionKeys', 'actionKeys', 'effectKeys', 'intensity', 'cooldownMinutes']
    : locationBoundDirector
      ? ['key', 'title', 'kind', 'regionKeys', 'locationKeys', 'actionKeys', 'effectKeys', 'conditionKeys', 'fingerprint', 'rumorKey', 'upgradeTemplateKey', 'intensity', 'weight', 'cooldownMinutes']
      : ['key', 'title', 'kind', 'regionKeys', 'actionKeys', 'effectKeys', 'conditionKeys', 'fingerprint', 'rumorKey', 'upgradeTemplateKey', 'intensity', 'weight', 'cooldownMinutes'])
  const randomEvents: TextOpenWorldParsedModulesV1['director']['randomEvents'] = rawRandomEvents.map((item, index) => ({
    key: key(item.key, `director.randomEvents[${index}].key`),
    title: text(item.title, `director.randomEvents[${index}].title`, 2_000),
    regionKeys: strings(item.regionKeys, `director.randomEvents[${index}].regionKeys`),
    locationKeys: locationBoundDirector ? strings(item.locationKeys, `director.randomEvents[${index}].locationKeys`) : [],
    actionKeys: strings(item.actionKeys, `director.randomEvents[${index}].actionKeys`),
    effectKeys: strings(item.effectKeys, `director.randomEvents[${index}].effectKeys`),
    intensity: int(item.intensity, `director.randomEvents[${index}].intensity`, 1, 10),
    cooldownMinutes: int(item.cooldownMinutes, `director.randomEvents[${index}].cooldownMinutes`, 0, 1_000_000),
    kind: legacyDirector ? 'atmosphere' : enumValue(item.kind, ['atmosphere', 'resource', 'encounter', 'clue', 'quest-upgrade'], `director.randomEvents[${index}].kind`),
    conditionKeys: legacyDirector ? [] : strings(item.conditionKeys, `director.randomEvents[${index}].conditionKeys`),
    fingerprint: legacyDirector ? `fingerprint.${String(item.key)}` : key(item.fingerprint, `director.randomEvents[${index}].fingerprint`),
    rumorKey: legacyDirector ? null : nullableKey(item.rumorKey, `director.randomEvents[${index}].rumorKey`),
    upgradeTemplateKey: legacyDirector ? null : nullableKey(item.upgradeTemplateKey, `director.randomEvents[${index}].upgradeTemplateKey`),
    weight: legacyDirector ? 100 : int(item.weight, `director.randomEvents[${index}].weight`, 1, 1_000_000),
  }))
  const regionRules = legacyDirector
    ? normalizedWorld.regions.map(region => ({ regionKey: region.key, settlementIntervalMinutes: 1440, initialPressure: 0, minimumPressure: 0, maximumPressure: 100, driftPerInterval: 0, stateBands: [{ key: 'stable', minimumPressure: 0 }] }))
    : catalog(director.regionRules, 'director.regionRules', ['regionKey', 'settlementIntervalMinutes', 'initialPressure', 'minimumPressure', 'maximumPressure', 'driftPerInterval', 'stateBands']).map((item, index) => {
        const minimumPressure = int(item.minimumPressure, `director.regionRules[${index}].minimumPressure`, -1_000_000, 1_000_000)
        const maximumPressure = int(item.maximumPressure, `director.regionRules[${index}].maximumPressure`, minimumPressure, 1_000_000)
        const stateBands = catalog(item.stateBands, `director.regionRules[${index}].stateBands`, ['key', 'minimumPressure'])
          .map((band, bandIndex) => ({ key: key(band.key, `director.regionRules[${index}].stateBands[${bandIndex}].key`), minimumPressure: int(band.minimumPressure, `director.regionRules[${index}].stateBands[${bandIndex}].minimumPressure`, minimumPressure, maximumPressure) }))
          .sort((left, right) => left.minimumPressure - right.minimumPressure)
        if (!stateBands.length || stateBands[0].minimumPressure !== minimumPressure || new Set(stateBands.map(band => band.key)).size !== stateBands.length || new Set(stateBands.map(band => band.minimumPressure)).size !== stateBands.length) fail(((sfDetailP0479)=>new SfProjectCopyText("/source_7f913cbe88703be23fc99f5c",`director.regionRules[${sfDetailP0479}]状态档位必须唯一并从minimumPressure开始`,{p0:sfDetailP0479}))(sfCopyParameter(index)))
        return {
          regionKey: key(item.regionKey, `director.regionRules[${index}].regionKey`),
          settlementIntervalMinutes: int(item.settlementIntervalMinutes, `director.regionRules[${index}].settlementIntervalMinutes`, 1, 1_000_000),
          initialPressure: int(item.initialPressure, `director.regionRules[${index}].initialPressure`, minimumPressure, maximumPressure),
          minimumPressure, maximumPressure,
          driftPerInterval: int(item.driftPerInterval, `director.regionRules[${index}].driftPerInterval`, -1_000_000, 1_000_000),
          stateBands,
        }
      })
  const templateKeys = keysOf(templates, 'director.templates'); const randomEventKeys = keysOf(randomEvents, 'director.randomEvents')
  const deckRegions = decks.map((item, index) => key(item.regionKey, `director.decks[${index}].regionKey`)); if (new Set(deckRegions).size !== deckRegions.length) fail(new SfProjectCopyText("/source_226070a448e7e84adb5d119a",'director.decks.regionKey重复')); requireRefs(deckRegions, regionKeys, new SfProjectCopyText("/source_2464f9c2cc5ee716a0aa2af2",'deck region'))
  requireSameKeys(deckRegions, [...regionKeys], new SfProjectCopyText("/source_77ab00c60ec49ca2e561739e",'region director decks'))
  requireSameKeys(regionRules.map(rule => rule.regionKey), [...regionKeys], new SfProjectCopyText("/source_b6fcac43458ff90ad81f29be",'region director rules'))
  templates.forEach((item, index) => {
    const questKey = key(item.questKey, `director.templates[${index}].questKey`); requireRef(questKey, questKeys, new SfProjectCopyText("/source_6f1c972fc31be565f70e3e5b",'template quest'))
    if (questRows.find(quest => quest.key === questKey)?.type !== 'template') fail(((sfDetailP0480)=>new SfProjectCopyText("/source_6638504b080de14b33f254d1",`director template必须引用template任务:${sfDetailP0480}`,{p0:sfDetailP0480}))(sfCopyParameter(questKey)))
    requireRefs(strings(item.regionKeys, `director.templates[${index}].regionKeys`), regionKeys, new SfProjectCopyText("/source_3b2ba0028349407364491b9c",'template region'))
    strings(item.variantTextKeys, `director.templates[${index}].variantTextKeys`); key(item.fingerprint, `director.templates[${index}].fingerprint`)
    int(item.cooldownMinutes, `director.templates[${index}].cooldownMinutes`, 0, 1_000_000)
    requireRefs(item.conditionKeys as string[], conditionKeys, new SfProjectCopyText("/source_432cf4661100908c3354daff",'director template condition'))
  })
  questRows.filter(item => item.type === 'template').forEach(item => {
    if (templates.filter(template => template.questKey === item.key).length !== 1) fail(((sfDetailP0481)=>new SfProjectCopyText("/source_330aa2600010df0daa3f71f6",`模板任务必须且只能绑定一个Director模板:${sfDetailP0481}`,{p0:sfDetailP0481}))(sfCopyParameter(String(item.key))))
  })
  randomEvents.forEach((item, index) => {
    text(item.title, `director.randomEvents[${index}].title`, 2_000)
    requireRefs(strings(item.regionKeys, `director.randomEvents[${index}].regionKeys`), regionKeys, new SfProjectCopyText("/source_689dd23494a44b3a188e9e20",'random event region'))
    requireRefs(item.locationKeys, locationKeys, new SfProjectCopyText("/source_43dc18a88ec57238716d747c",'random event location'))
    item.locationKeys.forEach(locationKey => {
      const locationRegionKey = normalizedWorld.locations.find(location => location.key === locationKey)?.regionKey
      if (!item.regionKeys.includes(locationRegionKey ?? '')) {
        fail(((sfDetailP0482,sfDetailP146)=>new SfProjectCopyText("/source_2a759231c65eeed38429ebf0",`随机事件地点不属于事件地区:${sfDetailP0482}:${sfDetailP146}`,{p0:sfDetailP0482,p1:sfDetailP146}))(sfCopyParameter(String(item.key)),sfCopyParameter(locationKey)))
      }
    })
    requireRefs(strings(item.actionKeys, `director.randomEvents[${index}].actionKeys`), actionKeys, new SfProjectCopyText("/source_66a0358ce84b4e231ff3bc3a",'random event action'))
    requireRefs(strings(item.effectKeys, `director.randomEvents[${index}].effectKeys`), effectKeys, new SfProjectCopyText("/source_f87332bf3d193fd291860693",'random event effect'))
    requireRefs(item.conditionKeys as string[], conditionKeys, new SfProjectCopyText("/source_47cb88c34fddd5ff3789421b",'random event condition'))
    int(item.intensity, `director.randomEvents[${index}].intensity`, 1, 10); int(item.cooldownMinutes, `director.randomEvents[${index}].cooldownMinutes`, 0, 1_000_000)
    if (item.effectKeys.some(effectKey => effects.find(effect => effect.key === effectKey)?.operation === 'settle-director')) fail(((sfDetailP0483)=>new SfProjectCopyText("/source_671bdbb10c50e243f09cb334",`随机事件不能嵌套Director结算:${sfDetailP0483}`,{p0:sfDetailP0483}))(sfCopyParameter(String(item.key))))
    const directorSafeOperations = new Set([
      'change-player-resource', 'grant-experience', 'apply-status', 'remove-status', 'grant-item', 'remove-item',
      'learn-skill', 'learn-recipe', 'change-currency', 'change-morality', 'change-faction-affinity',
      'set-story-modifier', 'reveal-knowledge', 'reveal-location', 'unlock-fast-travel', 'change-actor-state',
      'change-region-state', 'set-world-flag', 'earn-achievement', 'unlock-ending',
    ])
    item.effectKeys.forEach(effectKey => {
      const effect = effects.find(candidate => candidate.key === effectKey)!
      if (!directorSafeOperations.has(String(effect.operation))) fail(((sfDetailP0484,sfDetailP147)=>new SfProjectCopyText("/source_9d922909f47702d7c39cd6c9",`随机事件Effect需要独立授权或会破坏受保护流程:${sfDetailP0484}:${sfDetailP147}`,{p0:sfDetailP0484,p1:sfDetailP147}))(sfCopyParameter(String(item.key)),sfCopyParameter(effectKey)))
    })
  })
  if (authoredNarrativeModule) {
    const presentedEventKeys = randomEventPresentations.map((item, index) => key(item.randomEventKey, `narrative.randomEventPresentations[${index}].randomEventKey`))
    if (new Set(presentedEventKeys).size !== presentedEventKeys.length) fail(new SfProjectCopyText("/source_aaaf16a41c337ed6490b78d6",'每个随机事件只能有一个表现定义'))
    requireSameKeys(presentedEventKeys, [...randomEventKeys], new SfProjectCopyText("/source_05407b2cf2b047a0bef34290",'random event presentation coverage'))
    const eventSceneKeys = scenes.filter(scene => scene.sourceKind === 'random-event').map((scene, index) => key(scene.randomEventKey, `narrative.randomEventScenes[${index}].randomEventKey`))
    if (new Set(eventSceneKeys).size !== eventSceneKeys.length) fail(new SfProjectCopyText("/source_4aa3593525d2f8239214c029",'每个随机事件只能有一个场景'))
    requireSameKeys(eventSceneKeys, [...randomEventKeys], new SfProjectCopyText("/source_99ab6e1ecbba6b212f322408",'random event scene coverage'))
    scenes.filter(scene => scene.sourceKind === 'random-event').forEach(scene => {
      const event = randomEvents.find(candidate => candidate.key === scene.randomEventKey) ?? fail(((sfDetailP0485)=>new SfProjectCopyText("/source_e45f106ff6cb51ed7b62b985",`随机事件场景引用未知事件:${sfDetailP0485}`,{p0:sfDetailP0485}))(sfCopyParameter(String(scene.key))))
      if (!(event.regionKeys as string[]).includes(String(scene.regionKey))) fail(((sfDetailP0486)=>new SfProjectCopyText("/source_beb9734f291a4dfcfd6e2dd7",`随机事件场景地区不属于事件:${sfDetailP0486}`,{p0:sfDetailP0486}))(sfCopyParameter(String(scene.key))))
      const declaredActions = new Set(event.actionKeys as string[])
      if (strings(scene.actionKeys, ((sfDetailP0487)=>new SfProjectCopyText("/source_872e3b068da1c760cb0fd058",`random event scene ${sfDetailP0487} actionKeys`,{p0:sfDetailP0487}))(sfCopyParameter(String(scene.key)))).some(actionKey => !declaredActions.has(actionKey))) fail(((sfDetailP0488)=>new SfProjectCopyText("/source_8922bd7166eb7b8255bef802",`随机事件场景引用事件外Action:${sfDetailP0488}`,{p0:sfDetailP0488}))(sfCopyParameter(String(scene.key))))
    })
  }
  const fingerprints = [...templates.map(item => String(item.fingerprint)), ...randomEvents.map(item => String(item.fingerprint))]
  if (new Set(fingerprints).size !== fingerprints.length) fail(new SfProjectCopyText("/source_81f50780a7ae36c60fa5977f",'Director模板与随机事件fingerprint不能重复'))
  decks.forEach((item, index) => {
    const fixedQuestKeys = strings(item.questKeys, `director.decks[${index}].questKeys`); requireRefs(fixedQuestKeys, questKeys, new SfProjectCopyText("/source_8d4e34367d4957452ba65b8a",'deck quest'))
    fixedQuestKeys.forEach(questKey => {
      const quest = questRows.find(candidate => candidate.key === questKey)!
      if (quest.type !== 'ordinary' || quest.instantiationPolicy !== 'session-start' || quest.initialStatus !== 'available' || !strings(quest.regionKeys, ((sfDetailP0489)=>new SfProjectCopyText("/source_f80bcd1d93b5d92013243907",`director fixed quest ${sfDetailP0489}.regionKeys`,{p0:sfDetailP0489}))(sfCopyParameter(questKey))).includes(String(item.regionKey))) fail(((sfDetailP0490)=>new SfProjectCopyText("/source_9fb4810e3664444072386215",`固定牌只能引用本地区available普通任务:${sfDetailP0490}`,{p0:sfDetailP0490}))(sfCopyParameter(questKey)))
    })
    const deckTemplateKeys = strings(item.templateKeys, `director.decks[${index}].templateKeys`); requireRefs(deckTemplateKeys, templateKeys, new SfProjectCopyText("/source_6cfa6607eb9d2390d60ede47",'deck template'))
    deckTemplateKeys.forEach(templateKey => { if (!templates.find(template => template.key === templateKey)!.regionKeys.includes(String(item.regionKey))) fail(((sfDetailP0491)=>new SfProjectCopyText("/source_024eb60d642789b7e452c508",`牌组模板不属于地区:${sfDetailP0491}`,{p0:sfDetailP0491}))(sfCopyParameter(templateKey))) })
    const deckEventKeys = strings(item.randomEventKeys, `director.decks[${index}].randomEventKeys`); requireRefs(deckEventKeys, randomEventKeys, new SfProjectCopyText("/source_899382e9ac9fe9897f9f33ea",'deck event'))
    deckEventKeys.forEach(eventKey => { if (!randomEvents.find(event => event.key === eventKey)!.regionKeys.includes(String(item.regionKey))) fail(((sfDetailP0492)=>new SfProjectCopyText("/source_4b78a9393c21b5bd248fec96",`牌组随机事件不属于地区:${sfDetailP0492}`,{p0:sfDetailP0492}))(sfCopyParameter(eventKey))) })
    const maxRevealed = int(item.maximumRevealed, `director.decks[${index}].maximumRevealed`, 1, 1_000)
    const maxActive = int(item.maximumActive, `director.decks[${index}].maximumActive`, 1, 1_000)
    if (maxActive > maxRevealed || maxRevealed > directorRules.globalMaximumRevealed || maxActive > directorRules.globalMaximumActive) fail(new SfProjectCopyText("/source_c3bb1fe654afe90038463fbe",'deck任务预算不能超过局部或全局上限'))
    int(item.cooldownMinutes, `director.decks[${index}].cooldownMinutes`, 0, 1_000_000); int(item.blankWeight, `director.decks[${index}].blankWeight`, 0, 1_000_000)
    if (!(item.triggerKinds as unknown[]).length) fail(((sfDetailP0493)=>new SfProjectCopyText("/source_a73a136d668eddefb74440fa",`director.decks[${sfDetailP0493}]至少需要一个触发类型`,{p0:sfDetailP0493}))(sfCopyParameter(index)))
  })
  const normalizedDirector = {
    version: locationBoundDirector ? 3 as const : 2 as const,
    sourceVersion: legacyDirector ? 1 as const : locationBoundDirector ? 3 as const : 2 as const,
    rules: directorRules, decks, templates, randomEvents, regionRules,
  }
  if (directorActionModule !== !legacyDirector) fail(new SfProjectCopyText("/source_4bb8c349767b13ea007b1a35",'Action v14必须与Director v2一起发布'))
  if (directorActionModule) {
    requireRef(directorRules.systemActionKey, actionKeys, new SfProjectCopyText("/source_79d6e7acf7ca77c641cde057",'director system Action'))
    const action = actionRows.find(candidate => candidate.key === directorRules.systemActionKey) ?? fail(new SfProjectCopyText("/source_335f047220568a50c790c82b",'Director系统Action不存在'))
    const successEffectKeys = strings(action.successEffectKeys, new SfProjectCopyText("/source_f9ee6e74c03143e6351558f8",'director system Action.successEffectKeys'))
    const successEffects = successEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!)
    if (action.category !== 'director-action' || action.actorScope !== 'system' || action.targetScope !== 'none'
      || strings(action.locationKeys, new SfProjectCopyText("/source_1618e4b495be0ec56a159ddc",'director system Action.locationKeys')).length
      || strings(action.requirementConditionKeys, new SfProjectCopyText("/source_d925d6f9fdb7852e83397dbc",'director system Action.requirementConditionKeys')).length
      || strings(action.costEffectKeys, new SfProjectCopyText("/source_32a2f72e532d217237dfc591",'director system Action.costEffectKeys')).length
      || strings(action.failureEffectKeys, new SfProjectCopyText("/source_50f413eddfa8714ef1af77f1",'director system Action.failureEffectKeys')).length
      || successEffects.length !== 1 || successEffects[0].operation !== 'settle-director'
      || action.timeCostMinutes !== 0 || action.confirmationPolicy !== 'never'
      || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes != null) fail(new SfProjectCopyText("/source_841e0a2610cf5e60ebae8a98",'Director系统Action合同无效'))
    const settlementEffects = effects.filter(effect => effect.operation === 'settle-director')
    if (settlementEffects.length !== 1 || settlementEffects[0].key !== successEffects[0].key) fail(new SfProjectCopyText("/source_729ca31db69efdd6d212ef7f",'settle-director Effect必须且只能属于Director系统Action'))
    exact(row(settlementEffects[0].payload, new SfProjectCopyText("/source_d12486be79aab5f101076a9b",'director settlement effect.payload')), [], new SfProjectCopyText("/source_d12486be79aab5f101076a9b",'director settlement effect.payload'))
    actionRows.filter(candidate => candidate.key !== action.key).forEach(candidate => {
      const referenced = [...strings(candidate.costEffectKeys, ((sfDetailP0494)=>new SfProjectCopyText("/source_81205abf622782580ddc2524",`action ${sfDetailP0494} costs`,{p0:sfDetailP0494}))(sfCopyParameter(String(candidate.key)))), ...strings(candidate.successEffectKeys, ((sfDetailP0495)=>new SfProjectCopyText("/source_ccef780292bf459bc7f43ada",`action ${sfDetailP0495} success`,{p0:sfDetailP0495}))(sfCopyParameter(String(candidate.key)))), ...strings(candidate.failureEffectKeys, ((sfDetailP0496)=>new SfProjectCopyText("/source_1cfd966c20fa1600c68d3be7",`action ${sfDetailP0496} failures`,{p0:sfDetailP0496}))(sfCopyParameter(String(candidate.key))))]
      if (referenced.includes(String(settlementEffects[0].key))) fail(((sfDetailP0497)=>new SfProjectCopyText("/source_9d02a42624b959a81051b841",`settle-director只能由Director系统Action引用:${sfDetailP0497}`,{p0:sfDetailP0497}))(sfCopyParameter(String(candidate.key))))
    })
  }

  const knowledge = versioned(packageValue, 'knowledge')
  exact(knowledge, ['version', 'entries', 'rumors', 'achievements'], 'knowledge'); const entries = catalog(knowledge.entries, 'knowledge.entries', ['key', 'kind', 'title', 'content', 'sourceRefs', 'initialPlayerVisibility', 'actorKeys']); const rumors = catalog(knowledge.rumors, 'knowledge.rumors', ['key', 'knowledgeKey', 'text', 'reliability']); const achievements = array(knowledge.achievements, 'knowledge.achievements').map((value, index) => { const item = row(value, `knowledge.achievements[${index}]`); const ownerAction = Object.prototype.hasOwnProperty.call(item, 'grantAuthority'); exact(item, ownerAction ? ['key', 'title', 'description', 'conditionKeys', 'grantAuthority'] : ['key', 'title', 'description', 'conditionKeys'], `knowledge.achievements[${index}]`); return item }); const knowledgeKeys = keysOf(entries, 'knowledge.entries'); const rumorKeys = keysOf(rumors, 'knowledge.rumors'); keysOf(achievements, 'knowledge.achievements')
  const ownerActionAchievementCount = achievements.filter(item => Object.prototype.hasOwnProperty.call(item, 'grantAuthority')).length
  if (ownerActionAchievementCount !== 0 && ownerActionAchievementCount !== achievements.length) fail(new SfProjectCopyText("/source_ecabce8d2e83fcc0fcf38e05",'knowledge.achievements不能混用legacy与owner-action授予合同'))
  entries.forEach((item, index) => { enumValue(item.kind, ['location', 'actor', 'faction', 'enemy', 'lore', 'quest-clue'], `knowledge.entries[${index}].kind`); text(item.title, `knowledge.entries[${index}].title`, 2_000); text(item.content, `knowledge.entries[${index}].content`); strings(item.sourceRefs, `knowledge.entries[${index}].sourceRefs`, 'text'); enumValue(item.initialPlayerVisibility, ['hidden', 'rumor', 'known'], `knowledge.entries[${index}].initialPlayerVisibility`); requireRefs(strings(item.actorKeys, `knowledge.entries[${index}].actorKeys`), actorKeys, new SfProjectCopyText("/source_88ef55786d4a01a0fa201ba8",'knowledge actor')) })
  rumors.forEach((item, index) => { requireRef(key(item.knowledgeKey, `knowledge.rumors[${index}].knowledgeKey`), knowledgeKeys, new SfProjectCopyText("/source_b78241b2a1b3fc6d475f7f62",'rumor knowledge')); text(item.text, `knowledge.rumors[${index}].text`); enumValue(item.reliability, ['uncertain', 'likely', 'confirmed'], `knowledge.rumors[${index}].reliability`) })
  achievements.forEach((item, index) => { text(item.title, `knowledge.achievements[${index}].title`, 2_000); text(item.description, `knowledge.achievements[${index}].description`); const achievementConditionKeys = strings(item.conditionKeys, `knowledge.achievements[${index}].conditionKeys`); requireRefs(achievementConditionKeys, conditionKeys, new SfProjectCopyText("/source_ed5f50377c9bf3ab269260f5",'achievement condition')); if (Object.prototype.hasOwnProperty.call(item, 'grantAuthority') && (enumValue(item.grantAuthority, ['owner-action'], `knowledge.achievements[${index}].grantAuthority`) !== 'owner-action' || achievementConditionKeys.length)) fail(((sfDetailP0498)=>new SfProjectCopyText("/source_35d888dd66c3b5a9c6517e10",`knowledge.achievements[${sfDetailP0498}] owner-action不能声明Director条件`,{p0:sfDetailP0498}))(sfCopyParameter(index))) })
  randomEvents.forEach((item, index) => {
    requireRef(item.rumorKey as string | null, rumorKeys, `director.randomEvents[${index}].rumorKey`)
    requireRef(item.upgradeTemplateKey as string | null, templateKeys, `director.randomEvents[${index}].upgradeTemplateKey`)
    if (ownerActionAchievementCount > 0 && (item.effectKeys as string[]).some(effectKey => {
      const operation = effects.find(effect => effect.key === effectKey)?.operation
      return operation === 'reveal-knowledge' || operation === 'earn-achievement'
    })) fail(((sfDetailP0499)=>new SfProjectCopyText("/source_0147e16b9f28488159616ec8",`owner-action Knowledge或成就Effect不能由Director事件执行:${sfDetailP0499}`,{p0:sfDetailP0499}))(sfCopyParameter(String(item.key))))
    if (item.kind === 'atmosphere' && ((item.effectKeys as string[]).length || item.rumorKey != null || item.upgradeTemplateKey != null)) fail(((sfDetailP0500)=>new SfProjectCopyText("/source_ca6da3ac4905402f0a918b54",`氛围事件只能留下已见历程:${sfDetailP0500}`,{p0:sfDetailP0500}))(sfCopyParameter(String(item.key))))
    if (item.kind === 'clue' && (item.rumorKey == null || item.upgradeTemplateKey != null)) fail(((sfDetailP0501)=>new SfProjectCopyText("/source_83bfe1916d1887ebc0661743",`线索事件必须且只能绑定一条传闻:${sfDetailP0501}`,{p0:sfDetailP0501}))(sfCopyParameter(String(item.key))))
    if (item.kind === 'quest-upgrade' && item.upgradeTemplateKey == null) fail(((sfDetailP0502)=>new SfProjectCopyText("/source_d12c2d3164a782bc858fca05",`升级事件必须绑定任务模板:${sfDetailP0502}`,{p0:sfDetailP0502}))(sfCopyParameter(String(item.key))))
    if (item.kind !== 'quest-upgrade' && item.upgradeTemplateKey != null) fail(((sfDetailP0503)=>new SfProjectCopyText("/source_bf0c5268a6359b0c1c9467b8",`非升级事件不能绑定任务模板:${sfDetailP0503}`,{p0:sfDetailP0503}))(sfCopyParameter(String(item.key))))
    if (!['atmosphere', 'clue', 'quest-upgrade'].includes(String(item.kind)) && !(item.effectKeys as string[]).length && !(item.actionKeys as string[]).length) fail(((sfDetailP0504)=>new SfProjectCopyText("/source_375cf516a19444d97152e5a3",`资源或遭遇事件必须包含Action或Effect:${sfDetailP0504}`,{p0:sfDetailP0504}))(sfCopyParameter(String(item.key))))
  })
  if (ownerActionAchievementCount > 0) {
    const restAction = actionRows.find(action => action.key === 'action.rest.standard')
    if (!restAction || restAction.category !== 'rest' || restAction.actorScope !== 'player'
      || restAction.targetScope !== 'none'
      || strings(restAction.locationKeys, 'action.rest.standard.locationKeys').length
      || strings(restAction.requirementConditionKeys, 'action.rest.standard.requirementConditionKeys').length
      || restAction.repeatPolicy !== 'repeatable') {
      fail(new SfProjectCopyText("/source_5878f2be668f4adef6128830",'受治理Knowledge缺少可在任意地点执行的编译器休息Action'))
    }
    randomEvents.filter(event => event.rumorKey != null).forEach(event => {
      const propagationDecks = decks.filter(deck => deck.randomEventKeys.includes(event.key))
      if (!locationBoundDirector || event.regionKeys.length !== 1 || event.locationKeys.length !== 1
        || propagationDecks.length !== 1
        || propagationDecks[0]!.regionKey !== event.regionKeys[0]) {
        fail(((sfDetailP0505)=>new SfProjectCopyText("/source_5e1f1c0a32c241f133d8c56b",`受治理传闻事件必须冻结唯一地点并唯一进入对应地区牌组:${sfDetailP0505}`,{p0:sfDetailP0505}))(sfCopyParameter(event.key)))
      }
      if (!propagationDecks[0]!.triggerKinds.includes('rest')) {
        fail(((sfDetailP0506)=>new SfProjectCopyText("/source_fba23eb584245078d3730f67",`受治理传闻地区牌组缺少编译器保证可达的rest触发:${sfDetailP0506}`,{p0:sfDetailP0506}))(sfCopyParameter(event.key)))
      }
    })
  }
  if (authoredNarrativeModule) randomEventPresentations.forEach((item, index) => {
    requireRef(nullableKey(item.rumorKey, `narrative.randomEventPresentations[${index}].rumorKey`), rumorKeys, new SfProjectCopyText("/source_b7a87caed6f40770d8e034c1",'random event presentation rumor'))
    const event = randomEvents.find(candidate => candidate.key === item.randomEventKey) ?? fail(((sfDetailP0507)=>new SfProjectCopyText("/source_c830d1804f464f932a5ed4d1",`随机事件表现引用未知事件:${sfDetailP0507}`,{p0:sfDetailP0507}))(sfCopyParameter(String(item.key))))
    if (item.rumorKey !== event.rumorKey) fail(((sfDetailP0508)=>new SfProjectCopyText("/source_d127dea450459af8774ff9c0",`随机事件表现与Director传闻引用不一致:${sfDetailP0508}`,{p0:sfDetailP0508}))(sfCopyParameter(String(item.key))))
  })

  const presentation = versioned(packageValue, 'presentation', [1, 2, 3])
  const presentationSourceVersion = presentation.version as 1 | 2 | 3
  const legacyPresentationModule = presentation.version === 1
  exact(presentation, legacyPresentationModule
    ? ['version', 'textStyle', 'mediaSlots', 'taskTextVariants', 'tutorials']
    : ['version', 'textStyle', 'mapLayout', 'mediaSlots', 'taskTextVariants', 'tutorials'], 'presentation')
  const textStyle = row(presentation.textStyle, 'presentation.textStyle'); exact(textStyle, ['narrationTone', 'dialogueStyle', 'systemReceiptStyle'], 'presentation.textStyle'); ['narrationTone', 'dialogueStyle', 'systemReceiptStyle'].forEach(field => text(textStyle[field], `presentation.textStyle.${field}`))
  const sortedLayoutLocations = [...normalizedWorld.locations].sort((left, right) => left.key.localeCompare(right.key))
  const layoutColumns = Math.max(1, Math.ceil(Math.sqrt(sortedLayoutLocations.length)))
  const layoutRows = Math.max(1, Math.ceil(sortedLayoutLocations.length / layoutColumns))
  const fallbackLocationNodes = sortedLayoutLocations.map((location, index) => ({
    locationKey: location.key,
    x: Math.round(((index % layoutColumns) + 1) * 1000 / (layoutColumns + 1)),
    y: Math.round((Math.floor(index / layoutColumns) + 1) * 700 / (layoutRows + 1)),
  }))
  const fallbackMapLayout: TextOpenWorldParsedModulesV1['presentation']['mapLayout'] = {
    version: 1, coordinateSystem: 'normalized-1000', width: 1000, height: 700,
    source: 'deterministic-fallback', locationNodes: fallbackLocationNodes,
  }
  let mapLayout = fallbackMapLayout
  if (!legacyPresentationModule) {
    const layout = row(presentation.mapLayout, 'presentation.mapLayout')
    exact(layout, ['version', 'coordinateSystem', 'width', 'height', 'source', 'locationNodes'], 'presentation.mapLayout')
    if (layout.version !== 1 || layout.coordinateSystem !== 'normalized-1000'
      || layout.width !== 1000 || layout.height !== 700) fail(new SfProjectCopyText("/source_a744b2863973eab5291d4572",'presentation.mapLayout坐标合同无效'))
    const source = enumValue(layout.source, ['authored', 'deterministic-fallback'], 'presentation.mapLayout.source')
    const nodes = catalog(layout.locationNodes, 'presentation.mapLayout.locationNodes', ['locationKey', 'x', 'y']).map((item, index) => ({
      locationKey: key(item.locationKey, `presentation.mapLayout.locationNodes[${index}].locationKey`),
      x: int(item.x, `presentation.mapLayout.locationNodes[${index}].x`, 0, 1000),
      y: int(item.y, `presentation.mapLayout.locationNodes[${index}].y`, 0, 700),
    }))
    requireSameKeys(nodes.map(node => node.locationKey), [...locationKeys], new SfProjectCopyText("/source_24d03e6e9276c8f46a75fbba",'map layout location nodes'))
    if (new Set(nodes.map(node => `${node.x}:${node.y}`)).size !== nodes.length) fail(new SfProjectCopyText("/source_d1520bd8538d70a34f7223b8",'map layout地点坐标不能重叠'))
    if (source === 'deterministic-fallback'
      && canonicalProductProductionJsonV2(nodes) !== canonicalProductProductionJsonV2(fallbackLocationNodes)) {
      fail(new SfProjectCopyText("/source_a6aa846f9a6e6aa441540902",'deterministic-fallback地图布局与规范算法不一致'))
    }
    mapLayout = { version: 1, coordinateSystem: 'normalized-1000', width: 1000, height: 700, source, locationNodes: nodes }
  }
  const mediaSlotRows = catalog(presentation.mediaSlots, 'presentation.mediaSlots', presentation.version === 3
    ? ['key', 'kind', 'subjectKind', 'subjectKey', 'consumerRef', 'required', 'assetKey', 'fallbackText', 'altText']
    : ['key', 'kind', 'consumerRef', 'required', 'assetKey', 'fallbackText', 'altText'])
  const mediaSlots = mediaSlotRows.map((item, index): TextOpenWorldParsedModulesV1['presentation']['mediaSlots'][number] => {
    const slotKey = key(item.key, `presentation.mediaSlots[${index}].key`)
    const kind = enumValue(item.kind, ['map', 'portrait', 'background', 'item-icon', 'enemy-icon', 'audio'], `presentation.mediaSlots[${index}].kind`)
    let subjectKind: TextOpenWorldParsedModulesV1['presentation']['mediaSlots'][number]['subjectKind'] = 'ui'
    let subjectKey = `legacy:${slotKey}`
    if (presentation.version === 3) {
      subjectKind = enumValue(item.subjectKind, ['world', 'region', 'location', 'actor', 'scene', 'ui'], `presentation.mediaSlots[${index}].subjectKind`)
      subjectKey = key(item.subjectKey, `presentation.mediaSlots[${index}].subjectKey`)
    } else if (kind === 'map') {
      subjectKind = 'world'; subjectKey = 'world'
    } else if (kind === 'portrait' && slotKey.startsWith('media.portrait.')) {
      const inferred = slotKey.slice('media.portrait.'.length)
      if (KEY.test(inferred)) { subjectKind = 'actor'; subjectKey = inferred }
    } else if (kind === 'background' && slotKey.startsWith('media.background.')) {
      const inferred = slotKey.slice('media.background.'.length)
      if (KEY.test(inferred)) { subjectKind = 'location'; subjectKey = inferred }
    }
    return {
      key: slotKey, kind, subjectKind, subjectKey,
      consumerRef: text(item.consumerRef, `presentation.mediaSlots[${index}].consumerRef`, 1_000),
      required: bool(item.required, `presentation.mediaSlots[${index}].required`),
      assetKey: nullableKey(item.assetKey, `presentation.mediaSlots[${index}].assetKey`),
      fallbackText: text(item.fallbackText, `presentation.mediaSlots[${index}].fallbackText`, 5_000),
      altText: text(item.altText, `presentation.mediaSlots[${index}].altText`, 2_000),
    }
  })
  const variants = catalog(presentation.taskTextVariants, 'presentation.taskTextVariants', ['key', 'templateKey', 'title', 'description']); const tutorials = catalog(presentation.tutorials, 'presentation.tutorials', ['key', 'triggerActionKey', 'targetUiKey', 'title', 'body']); const mediaSlotKeys = keysOf(mediaSlots as unknown as Row[], 'presentation.mediaSlots'); const variantKeys = keysOf(variants, 'presentation.taskTextVariants'); keysOf(tutorials, 'presentation.tutorials')
  if ([...mediaSlotKeys].sort().join(',') !== [...packageValue.mediaManifest.slotKeys].sort().join(',')) fail(new SfProjectCopyText("/source_947a7244065c3961f664c5d2",'presentation.mediaSlots与根mediaManifest.slotKeys不一致'))
  mediaSlots.forEach((item, index) => {
    if (item.required !== packageValue.mediaManifest.requiredSlotKeys.includes(item.key)) fail(((sfDetailP0509)=>new SfProjectCopyText("/source_82498bdbf2f728115e8134d2",`presentation.mediaSlots[${sfDetailP0509}].required与根manifest不一致`,{p0:sfDetailP0509}))(sfCopyParameter(index)))
    if (item.subjectKind === 'region') requireRef(item.subjectKey, regionKeys, `presentation.mediaSlots[${index}].subjectKey`)
    if (item.subjectKind === 'location') requireRef(item.subjectKey, locationKeys, `presentation.mediaSlots[${index}].subjectKey`)
    if (item.subjectKind === 'actor') requireRef(item.subjectKey, actorKeys, `presentation.mediaSlots[${index}].subjectKey`)
    if (item.subjectKind === 'scene') requireRef(item.subjectKey, sceneKeys, `presentation.mediaSlots[${index}].subjectKey`)
  })
  normalizedWorld.regions.forEach((item, index) => requireRefs(item.presentationRefs, mediaSlotKeys, `world.regions[${index}].presentationRefs`))
  normalizedWorld.locations.forEach((item, index) => requireRefs(item.presentationRefs, mediaSlotKeys, `world.locations[${index}].presentationRefs`))
  variants.forEach((item, index) => { requireRef(key(item.templateKey, `presentation.taskTextVariants[${index}].templateKey`), templateKeys, new SfProjectCopyText("/source_1fe9968b307522bf18350e85",'task text template')); text(item.title, `presentation.taskTextVariants[${index}].title`, 2_000); text(item.description, `presentation.taskTextVariants[${index}].description`) })
  templates.forEach((item, index) => requireRefs(strings(item.variantTextKeys, `director.templates[${index}].variantTextKeys`), variantKeys, new SfProjectCopyText("/source_6b6be7e2e65d2a771b9f44d9",'template text variant')))
  templates.forEach((item, index) => {
    const templateKey = key(item.key, `director.templates[${index}].key`)
    const expectedCount = packageValue.calibration.randomTaskExpression.buildVariantsPerTemplate
    requireSameKeys(
      strings(item.variantTextKeys, `director.templates[${index}].variantTextKeys`),
      variants.filter(variant => variant.templateKey === templateKey).map(variant => String(variant.key)),
      ((sfDetailP0510)=>new SfProjectCopyText("/source_aa43fd935946896aa5a28c8d",`template ${sfDetailP0510} text variants`,{p0:sfDetailP0510}))(sfCopyParameter(templateKey)),
    )
    if (strings(item.variantTextKeys, `director.templates[${index}].variantTextKeys`).length !== expectedCount) {
      fail(((sfDetailP0511,sfDetailP148)=>new SfProjectCopyText("/source_2755a1ccbc828b4a085516f6",`template ${sfDetailP0511} 必须提供${sfDetailP148}个构建期变体`,{p0:sfDetailP0511,p1:sfDetailP148}))(sfCopyParameter(templateKey),sfCopyParameter(expectedCount)))
    }
  })
  tutorials.forEach((item, index) => { requireRef(key(item.triggerActionKey, `presentation.tutorials[${index}].triggerActionKey`), actionKeys, new SfProjectCopyText("/source_da709c12092ca8d990943c5e",'tutorial action')); key(item.targetUiKey, `presentation.tutorials[${index}].targetUiKey`); text(item.title, `presentation.tutorials[${index}].title`, 2_000); text(item.body, `presentation.tutorials[${index}].body`) })

  // Cross-owner references that can only be checked after every catalog exists.
  storylines.forEach((item, index) => {
    const ownerKey = nullableKey(item.ownerKey, `narrative.storylines[${index}].ownerKey`)
    if (item.ownerKind === 'character') requireRef(ownerKey, actorKeys, new SfProjectCopyText("/source_d5eba43b30018f70c1a51a21",'character storyline owner'))
    else if (item.ownerKind === 'faction') requireRef(ownerKey, factionKeys, new SfProjectCopyText("/source_d61599afd5b83c4f5d2504de",'faction storyline owner'))
    else if (item.ownerKind === 'region') requireRef(ownerKey, regionKeys, new SfProjectCopyText("/source_dc97450fd4b129ecc947cdc2",'region storyline owner'))
  })
  questRows.forEach((item, index) => {
    const ownerKey = nullableKey(item.ownerKey, `quests.quests[${index}].ownerKey`)
    if (ownerKey && !actorKeys.has(ownerKey) && !factionKeys.has(ownerKey) && !regionKeys.has(ownerKey) && !locationKeys.has(ownerKey)) fail(((sfDetailP0512)=>new SfProjectCopyText("/source_db3a87f029747ff879eb5bf1",`quest owner不存在:${sfDetailP0512}`,{p0:sfDetailP0512}))(sfCopyParameter(ownerKey)))
  })
  actionRows.forEach((item, index) => {
    if (item.targetScope === 'vendor' && normalizedVendors.length === 0) fail(((sfDetailP0513)=>new SfProjectCopyText("/source_3c6ab65693388d78dbb4683a",`actions.actions[${sfDetailP0513}] 需要vendor但目录为空`,{p0:sfDetailP0513}))(sfCopyParameter(index)))
  })
  effects.filter(effect => effect.operation === 'set-story-modifier').forEach(effect => {
    const payload = row(effect.payload, ((sfDetailP0514)=>new SfProjectCopyText("/source_4725a580085ee49067e7f5ea",`story modifier effect ${sfDetailP0514}.payload`,{p0:sfDetailP0514}))(sfCopyParameter(String(effect.key))))
    const actorKey = key(payload.actorKey, ((sfDetailP0515)=>new SfProjectCopyText("/source_93cfb0f7bfc8ec4492b2daf7",`story modifier effect ${sfDetailP0515}.actorKey`,{p0:sfDetailP0515}))(sfCopyParameter(String(effect.key))))
    const value = numberValue(payload.value, ((sfDetailP0516)=>new SfProjectCopyText("/source_f0c4aea8a195f7e7213c573a",`story modifier effect ${sfDetailP0516}.value`,{p0:sfDetailP0516}))(sfCopyParameter(String(effect.key))), -10_000, 10_000)
    if (!storyModifiers.some(modifier => modifier.actorKey === actorKey && modifier.value === value)) {
      fail(((sfDetailP0517)=>new SfProjectCopyText("/source_b26bb51ad864ab2cce10b51e",`故事修正Effect必须匹配Release预制修正:${sfDetailP0517}`,{p0:sfDetailP0517}))(sfCopyParameter(String(effect.key))))
    }
  })
  const relationshipConditionKeys = new Set(conditions.filter(condition => usesRelationshipCondition(condition.expression)).map(condition => String(condition.key)))
  const mainlineQuestKeys = new Set(questRows.filter(quest => quest.type === 'mainline').map(quest => String(quest.key)))
  questRows.filter(quest => mainlineQuestKeys.has(String(quest.key))).forEach(quest => {
    if (strings(quest.prerequisiteConditionKeys, ((sfDetailP0518)=>new SfProjectCopyText("/source_860bea6a320b42a110c5288c",`mainline quest ${sfDetailP0518} prerequisites`,{p0:sfDetailP0518}))(sfCopyParameter(String(quest.key)))).some(conditionKey => relationshipConditionKeys.has(conditionKey))) {
      fail(((sfDetailP0519)=>new SfProjectCopyText("/source_aabd96434aa5f7e0eada8dd4",`主线任务不能由道德、阵营或态度条件锁定:${sfDetailP0519}`,{p0:sfDetailP0519}))(sfCopyParameter(String(quest.key))))
    }
  })
  questStages.filter(stage => mainlineQuestKeys.has(String(stage.questKey))).forEach(stage => {
    if (strings(stage.completionConditionKeys, ((sfDetailP0520)=>new SfProjectCopyText("/source_89203e2ecda54f024ff070a1",`mainline stage ${sfDetailP0520} completion conditions`,{p0:sfDetailP0520}))(sfCopyParameter(String(stage.key)))).some(conditionKey => relationshipConditionKeys.has(conditionKey))) {
      fail(((sfDetailP0521)=>new SfProjectCopyText("/source_a2730cdd249b7b1a899fac4a",`主线Stage不能由道德、阵营或态度条件锁定:${sfDetailP0521}`,{p0:sfDetailP0521}))(sfCopyParameter(String(stage.key))))
    }
    array(stage.objectiveKeys, ((sfDetailP0522)=>new SfProjectCopyText("/source_40564353f1a0226165fcd62c",`mainline stage ${sfDetailP0522} objectiveKeys`,{p0:sfDetailP0522}))(sfCopyParameter(String(stage.key)))).forEach(objectiveKey => {
      const objective = objectives.find(item => item.key === objectiveKey)!
      if (objective.optional === true) return
      const objectiveActions = strings(objective.actionKeys, ((sfDetailP0523)=>new SfProjectCopyText("/source_d2c9170a86390dd600862b43",`mainline objective ${sfDetailP0523} actionKeys`,{p0:sfDetailP0523}))(sfCopyParameter(String(objective.key)))).map(actionKey => actionRows.find(action => action.key === actionKey)!)
      if (!objectiveActions.some(action => !strings(action.requirementConditionKeys, ((sfDetailP0524)=>new SfProjectCopyText("/source_fcf1da1b24968eadb4d0bd2d",`mainline objective action ${sfDetailP0524} requirements`,{p0:sfDetailP0524}))(sfCopyParameter(String(action.key)))).some(conditionKey => relationshipConditionKeys.has(conditionKey)))) {
        fail(((sfDetailP0525)=>new SfProjectCopyText("/source_b25f34c74182a1c0ebed1c89",`主线必需Objective至少需要一条不受关系数值阻断的Action:${sfDetailP0525}`,{p0:sfDetailP0525}))(sfCopyParameter(String(objective.key))))
      }
    })
  })
  actionRows.filter(action => ['accept-quest', 'quest-action'].includes(String(action.category))).forEach(action => {
    const touchesMainline = strings(action.successEffectKeys, ((sfDetailP0526)=>new SfProjectCopyText("/source_c56eca5fe9edbe6723b7fa83",`mainline lifecycle action ${sfDetailP0526} effects`,{p0:sfDetailP0526}))(sfCopyParameter(String(action.key))))
      .map(effectKey => effects.find(effect => effect.key === effectKey)!)
      .some(effect => effect.operation === 'transition-quest' && mainlineQuestKeys.has(String(row(effect.payload, ((sfDetailP0527)=>new SfProjectCopyText("/source_c33c0bc9c77051ff3a6221cc",`mainline lifecycle effect ${sfDetailP0527}.payload`,{p0:sfDetailP0527}))(sfCopyParameter(String(effect.key)))).questKey)))
    if (touchesMainline && strings(action.requirementConditionKeys, ((sfDetailP0528)=>new SfProjectCopyText("/source_6b368e631b17da1643d80b5e",`mainline lifecycle action ${sfDetailP0528} requirements`,{p0:sfDetailP0528}))(sfCopyParameter(String(action.key)))).some(conditionKey => relationshipConditionKeys.has(conditionKey))) {
      fail(((sfDetailP0529)=>new SfProjectCopyText("/source_9d29164283a49180a8a7be2f",`主线生命周期Action不能由道德、阵营或态度条件锁定:${sfDetailP0529}`,{p0:sfDetailP0529}))(sfCopyParameter(String(action.key))))
    }
  })
  if (crimeActionModule !== crimeRelationships) fail(new SfProjectCopyText("/source_0e70dcfcd5c9994ef65ba8ad",'Action v8必须与Relationship v3一起发布'))
  if (crimeActionModule) {
    const actionCrimeRows = actionRows.filter(action => ['steal', 'deceive', 'crime'].includes(String(action.category)))
    requireSameKeys(crimeActions.map(item => String(item.actionKey)), actionCrimeRows.map(item => String(item.key)), new SfProjectCopyText("/source_f21e541fca25bd3f5756c248",'犯罪定义与Action覆盖'))
    const crimeActionKeys = new Set(actionCrimeRows.map(action => String(action.key)))
    const crimeEffectKeys = new Set(crimeActions.flatMap(crime => {
      const action = actionRows.find(item => item.key === crime.actionKey)!
      return [
        ...strings(action.costEffectKeys, ((sfDetailP0530)=>new SfProjectCopyText("/source_18348672d7e787c8688ac055",`crime action ${sfDetailP0530} costEffectKeys`,{p0:sfDetailP0530}))(sfCopyParameter(String(crime.key)))),
        ...strings(action.successEffectKeys, ((sfDetailP0531)=>new SfProjectCopyText("/source_6a031e160ed604478e894813",`crime action ${sfDetailP0531} successEffectKeys`,{p0:sfDetailP0531}))(sfCopyParameter(String(crime.key)))),
        ...strings(action.failureEffectKeys, ((sfDetailP0532)=>new SfProjectCopyText("/source_011e549af426dce34cd07fe0",`crime action ${sfDetailP0532} failureEffectKeys`,{p0:sfDetailP0532}))(sfCopyParameter(String(crime.key)))),
        ...strings(crime.witnessedEffectKeys, ((sfDetailP0533)=>new SfProjectCopyText("/source_4ade172945f3b7778c2ffa37",`crime action ${sfDetailP0533} witnessedEffectKeys`,{p0:sfDetailP0533}))(sfCopyParameter(String(crime.key)))),
      ]
    }))
    actionRows.filter(action => !crimeActionKeys.has(String(action.key))).forEach(action => {
      const referencedEffectKeys = [
        ...strings(action.costEffectKeys, ((sfDetailP0534)=>new SfProjectCopyText("/source_45d350171f39c899b9727353",`action ${sfDetailP0534} costEffectKeys`,{p0:sfDetailP0534}))(sfCopyParameter(String(action.key)))),
        ...strings(action.successEffectKeys, ((sfDetailP0535)=>new SfProjectCopyText("/source_5485b08e1f82cde7513df5ff",`action ${sfDetailP0535} successEffectKeys`,{p0:sfDetailP0535}))(sfCopyParameter(String(action.key)))),
        ...strings(action.failureEffectKeys, ((sfDetailP0536)=>new SfProjectCopyText("/source_3f5ccafef4624c820ec00d0b",`action ${sfDetailP0536} failureEffectKeys`,{p0:sfDetailP0536}))(sfCopyParameter(String(action.key)))),
      ]
      if (referencedEffectKeys.some(effectKey => crimeEffectKeys.has(effectKey))) {
        fail(((sfDetailP0537)=>new SfProjectCopyText("/source_5bcc9f3ad9cf6d92aa2a4cc3",`犯罪专用Effect不能被非犯罪Action引用:${sfDetailP0537}`,{p0:sfDetailP0537}))(sfCopyParameter(String(action.key))))
      }
    })
    const witnessedEffectOwners = new Map<string, string>()
    crimeActions.forEach(crime => {
      const action = actionRows.find(item => item.key === crime.actionKey)!
      const label = ((p0) => new SfProjectCopyText('/source_7bb51bab1f5786f04807ae9b', `crime action ${p0}`, { p0 }))(String(crime.key))
      const locationKeys = strings(action.locationKeys, sfCopyPath(["",".locationKeys"],[sfCopyParameter(label)]))
      const costEffectKeys = strings(action.costEffectKeys, sfCopyPath(["",".costEffectKeys"],[sfCopyParameter(label)]))
      const successEffectKeys = strings(action.successEffectKeys, sfCopyPath(["",".successEffectKeys"],[sfCopyParameter(label)]))
      const failureEffectKeys = strings(action.failureEffectKeys, sfCopyPath(["",".failureEffectKeys"],[sfCopyParameter(label)]))
      const witnessedEffectKeys = strings(crime.witnessedEffectKeys, sfCopyPath(["",".witnessedEffectKeys"],[sfCopyParameter(label)]))
      if (action.category !== crime.kind || action.actorScope !== 'player' || action.targetScope !== 'actor'
        || locationKeys.length !== 1 || locationKeys[0] !== crime.locationKey
        || action.confirmationPolicy === 'never' || action.repeatPolicy !== 'once'
        || action.cooldownMinutes != null || action.timeCostMinutes !== 0
        || !successEffectKeys.length || !failureEffectKeys.length || !witnessedEffectKeys.length) fail(((sfDetailP0538)=>new SfProjectCopyText("/source_f31c2ca2f0420ee2b207881c",`${sfDetailP0538}合同无效`,{p0:sfDetailP0538}))(sfCopyParameter(label)))
      const allEffectKeys = [...costEffectKeys, ...successEffectKeys, ...failureEffectKeys, ...witnessedEffectKeys]
      if (new Set(allEffectKeys).size !== allEffectKeys.length) fail(((sfDetailP0539)=>new SfProjectCopyText("/source_e56cc6c377e06f1547343615",`${sfDetailP0539}各分支Effect不能重复`,{p0:sfDetailP0539}))(sfCopyParameter(label)))
      const allowedOperations = new Set(['change-morality', 'change-faction-affinity', 'grant-item', 'set-world-flag', 'reveal-knowledge'])
      allEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!).forEach(effect => {
        if (!allowedOperations.has(String(effect.operation))) fail(((sfDetailP0540,sfDetailP149)=>new SfProjectCopyText("/source_5f0014a57c6c8012dd824873",`${sfDetailP0540}包含首版犯罪边界外Effect:${sfDetailP149}`,{p0:sfDetailP0540,p1:sfDetailP149}))(sfCopyParameter(label),sfCopyParameter(String(effect.key))))
        if (effect.operation === 'change-morality' && Number(row(effect.payload, `${label}.${String(effect.key)}.payload`).amount) >= 0) {
          fail(((sfDetailP0541,sfDetailP150)=>new SfProjectCopyText("/source_f2b7ccc818c789e4cfb7db09",`${sfDetailP0541}不能通过犯罪提高或刷取道德:${sfDetailP150}`,{p0:sfDetailP0541,p1:sfDetailP150}))(sfCopyParameter(label),sfCopyParameter(String(effect.key))))
        }
      })
      for (const branch of [successEffectKeys, failureEffectKeys]) {
        if (!branch.map(effectKey => effects.find(effect => effect.key === effectKey)!).some(effect => effect.operation === 'change-morality')) {
          fail(((sfDetailP0542)=>new SfProjectCopyText("/source_fdf91db955d46d5f9375dcfe",`${sfDetailP0542}成功和失败分支都必须记录负向道德后果`,{p0:sfDetailP0542}))(sfCopyParameter(label)))
        }
      }
      if (crime.kind === 'steal' && !successEffectKeys.map(effectKey => effects.find(effect => effect.key === effectKey)!).some(effect => effect.operation === 'grant-item')) {
        fail(((sfDetailP0543)=>new SfProjectCopyText("/source_ecd1ec70501f7dabde0a039d",`${sfDetailP0543}偷窃成功分支必须产生预制物品结果`,{p0:sfDetailP0543}))(sfCopyParameter(label)))
      }
      witnessedEffectKeys.forEach(effectKey => {
        const operation = effects.find(effect => effect.key === effectKey)?.operation
        if (ownerActionAchievementCount > 0
          && (operation === 'reveal-knowledge' || operation === 'earn-achievement')) {
          fail(((sfDetailP0544)=>new SfProjectCopyText("/source_ef91b77c46a92a2684e93bc4",`owner-action Knowledge或成就Effect不能作为犯罪目击后果:${sfDetailP0544}`,{p0:sfDetailP0544}))(sfCopyParameter(effectKey)))
        }
        if (witnessedEffectOwners.has(effectKey)) fail(((sfDetailP0545)=>new SfProjectCopyText("/source_2ecc48ebed338c8c67dcb18c",`目击后果Effect不能被多个犯罪定义共享:${sfDetailP0545}`,{p0:sfDetailP0545}))(sfCopyParameter(effectKey)))
        witnessedEffectOwners.set(effectKey, String(crime.key))
        if (actionRows.some(candidate => [...strings(candidate.costEffectKeys, ((sfDetailP0546)=>new SfProjectCopyText("/source_81205abf622782580ddc2524",`action ${sfDetailP0546} costs`,{p0:sfDetailP0546}))(sfCopyParameter(String(candidate.key)))), ...strings(candidate.successEffectKeys, ((sfDetailP0547)=>new SfProjectCopyText("/source_ccef780292bf459bc7f43ada",`action ${sfDetailP0547} success`,{p0:sfDetailP0547}))(sfCopyParameter(String(candidate.key)))), ...strings(candidate.failureEffectKeys, ((sfDetailP0548)=>new SfProjectCopyText("/source_868c574b1cb57a57f8c57ec2",`action ${sfDetailP0548} failure`,{p0:sfDetailP0548}))(sfCopyParameter(String(candidate.key))))].includes(effectKey))) {
          fail(((sfDetailP0549)=>new SfProjectCopyText("/source_7b52695072165e1264078229",`目击后果Effect不能静态绑定到Action分支:${sfDetailP0549}`,{p0:sfDetailP0549}))(sfCopyParameter(effectKey)))
        }
      })
    })
  }
  if (!travelPointKeys.size) fail(new SfProjectCopyText("/source_1fc411f1aba5ccaa5b00a4a5",'首版至少需要一个快速旅行点'))

  return {
    narrative: structuredClone(narrative) as unknown as TextOpenWorldParsedModulesV1['narrative'],
    world: normalizedWorld,
    actors: {
      ...structuredClone(actors), version: 3,
      actors: structuredClone(actorRows), schedules: structuredClone(schedules), serviceContinuity: structuredClone(serviceContinuityRows),
    } as unknown as TextOpenWorldParsedModulesV1['actors'],
    quests: { ...structuredClone(quests), version: 2, quests: structuredClone(questRows), stages: structuredClone(questStages) } as unknown as TextOpenWorldParsedModulesV1['quests'],
    actions: structuredClone(actions) as unknown as TextOpenWorldParsedModulesV1['actions'],
    progression: (structuredProgressionModule
      ? { ...structuredClone(progression), sourceVersion: 2, skills: structuredClone(skills), statuses: structuredClone(statuses) }
      : structuredClone(progression)) as unknown as TextOpenWorldParsedModulesV1['progression'],
    combat: normalizedCombat,
    items: structuredClone(items) as unknown as TextOpenWorldParsedModulesV1['items'],
    crafting: normalizedCrafting,
    economy: structuredClone(normalizedEconomy),
    relationships: {
      ...structuredClone(relationships), version: crimeRelationships ? 3 : 2, unaffiliatedMoralityMultiplier,
      factionMorality: structuredClone(factionMorality), attitudeBands: structuredClone(attitudeBands), crimeActions: structuredClone(crimeActions),
    } as unknown as TextOpenWorldParsedModulesV1['relationships'],
    'time-weather': { ...structuredClone(timeWeather), weatherUpdateIntervalMinutes } as unknown as TextOpenWorldParsedModulesV1['time-weather'],
    director: structuredClone(normalizedDirector),
    knowledge: structuredClone(knowledge) as unknown as TextOpenWorldParsedModulesV1['knowledge'],
    presentation: {
      ...structuredClone(presentation), version: 3, sourceVersion: presentationSourceVersion,
      mapLayout, mediaSlots: structuredClone(mediaSlots),
    } as unknown as TextOpenWorldParsedModulesV1['presentation'],
  }
}
