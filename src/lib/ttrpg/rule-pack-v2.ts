import { projectCopyParts as diagnosticParts } from '../../i18n/project-copy-value'
import type { ProjectCopyFragment } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy, captureProjectCopyParameter as sfForwardedParameter } from "../../i18n/project-copy-value"
import { parseTtrpgOpenInteractionBindingV1,assertTtrpgOpenInteractionActionV1 } from './open-interaction'
import type { RulePackV1 } from '../types'
import type { RulePackV2, TtrpgOpenFactPolicyV1, TtrpgOpenGenericCheckV1, TtrpgOracleTableV1, TtrpgOpenSocialTierMappingV1, TtrpgOpenTimePolicyV1 } from './open-contract'
import { OPEN_FACT_PREDICATES } from './open-contract'
import { parseRulePackV1 } from './rule-pack'
import { createTtrpgOpenUsagePoolsV1 } from './ability-ledger'
import { parsePredicate } from './open-content-predicates'
import * as p from './open-contract-parse'
export type { RulePackV2 } from './open-contract'

const MECHANICAL_FIELDS = ['schema', 'version', 'ruleSystemId', 'ruleSystemVersion', 'title', 'description', 'license', 'attributes', 'derivedStats', 'diceModels', 'checks', 'resources', 'conditions', 'actions', 'turnStructure', 'items', 'advancement', 'characterSheetUi', 'compendium', 'migrations', 'tests'] as const
const OPEN_FIELDS = ['runFormat', 'oracles', 'factPolicy', 'genericChecks', 'socialTierMappings', 'timePolicy'] as const

function mechanicalInput(root: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(MECHANICAL_FIELDS.map(k => [k, k === 'version' ? 1 : root[k]]))
}
export function parseTtrpgOpenFactPolicyV1(value: unknown, label: string | ProjectCopyFragment = 'factPolicy'): TtrpgOpenFactPolicyV1 {
  const r = p.record(value, ['predicateKey', 'valueType', 'cardinality', 'allowedKinds', 'mutuallyExclusiveWith', 'authority', 'allowNewSubjects'], label)
  const a = p.record(r.authority, ['invariant', 'initialState', 'session'], diagnosticParts([label, '.authority']))
  const owner = (v: unknown, l: string | ProjectCopyFragment) => p.oneOf(v, ['semantic-fact', 'entity', 'inventory', 'social-ledger'], l)
  const result: TtrpgOpenFactPolicyV1 = {
    predicateKey: p.oneOf(r.predicateKey, OPEN_FACT_PREDICATES, label),
    valueType: p.oneOf(r.valueType, ['boolean', 'number', 'string', 'entity-ref'], label),
    cardinality: p.oneOf(r.cardinality, ['one', 'many'], label),
    allowedKinds: p.unique(p.list(r.allowedKinds, label, (v, l) => p.oneOf(v, ['entity', 'relation', 'state', 'event-truth', 'location', 'item'], l), 6, 1), label),
    mutuallyExclusiveWith: p.unique(p.list(r.mutuallyExclusiveWith, label, (v, l) => p.oneOf(v, OPEN_FACT_PREDICATES, l), 12), label),
    authority: { invariant: p.nullable(a.invariant, owner, label), initialState: p.nullable(a.initialState, owner, label), session: p.nullable(a.session, owner, label) },
    allowNewSubjects: p.bool(r.allowNewSubjects, label),
  }
  const mechanicalOwner = result.predicateKey === 'owns' ? 'inventory'
    : ['allied-with', 'hostile-to', 'owes'].includes(result.predicateKey) ? 'social-ledger'
      : ['located-at', 'damaged', 'destroyed', 'blocked', 'open'].includes(result.predicateKey) ? 'entity' : null
  if (mechanicalOwner) {
    if (result.authority.invariant !== null || result.authority.initialState !== mechanicalOwner || result.authority.session !== mechanicalOwner) p.fail(((sfForwardedP0) => new SfForwardedCopy("/source_ec911fff14ea6454fd02b738",`${sfForwardedP0}: 机械谓词权威映射无效`,{p0:sfForwardedP0}))(sfForwardedParameter(label)))
  } else if (Object.values(result.authority).some(o => o !== null && o !== 'semantic-fact') || !Object.values(result.authority).some(Boolean)) {
    p.fail(((sfForwardedP02) => new SfForwardedCopy("/source_615bcafcaea53d8bad6bc55f",`${sfForwardedP02}: 语义谓词权威映射无效`,{p0:sfForwardedP02}))(sfForwardedParameter(label)))
  }
  const requiredType = ['exists', 'destroyed', 'blocked', 'open', 'allied-with', 'hostile-to', 'knows'].includes(result.predicateKey) ? 'boolean'
    : ['located-at', 'owns'].includes(result.predicateKey) ? 'entity-ref'
      : ['owes', 'damaged'].includes(result.predicateKey) ? 'number' : 'string'
  if (result.valueType !== requiredType) p.fail(((sfForwardedP03) => new SfForwardedCopy("/source_d8aaa249a825b800366464bb",`${sfForwardedP03}: owner/valueType 不匹配`,{p0:sfForwardedP03}))(sfForwardedParameter(label)))
  const many = ['knows', 'allied-with', 'hostile-to', 'owes', 'promised'].includes(result.predicateKey)
  if ((result.cardinality === 'many') !== many) p.fail(((sfForwardedP04) => new SfForwardedCopy("/source_4fec0a7c5194da9995bb2b58",`${sfForwardedP04}: cardinality 不匹配`,{p0:sfForwardedP04}))(sfForwardedParameter(label)))
  if (result.mutuallyExclusiveWith.includes(result.predicateKey)) p.fail(((sfForwardedP05) => new SfForwardedCopy("/source_7e1ae3ba823e0153ca39d23f",`${sfForwardedP05}: 不得与自身互斥`,{p0:sfForwardedP05}))(sfForwardedParameter(label)))
  const allowedExclusions = result.predicateKey === 'open' ? ['blocked'] : result.predicateKey === 'blocked' ? ['open']
    : result.predicateKey === 'allied-with' ? ['hostile-to'] : result.predicateKey === 'hostile-to' ? ['allied-with'] : []
  if (result.mutuallyExclusiveWith.some(k => !allowedExclusions.includes(k))) p.fail(((sfForwardedP06) => new SfForwardedCopy("/source_d847452faf86e6baf0581164",`${sfForwardedP06}: 不允许跨 owner 互斥`,{p0:sfForwardedP06}))(sfForwardedParameter(label)))
  return result
}
function oracle(value: unknown, label: string | ProjectCopyFragment, rule: RulePackV1): TtrpgOracleTableV1 {
  const r = p.record(value, ['oracleKey', 'title', 'kind', 'diceModelKey', 'audience', 'chaosCoupled', 'likelihood', 'entries', 'interpretation', 'tests', 'sourceRefs'], label)
  const diceModelKey = p.key(r.diceModelKey, label)
  const dice = rule.diceModels.find(d => d.key === diceModelKey)
  if (!dice) return p.fail(((sfForwardedP07) => new SfForwardedCopy("/source_b54fc184051646a663a207c6",`${sfForwardedP07}: 未知 diceModelKey`,{p0:sfForwardedP07}))(sfForwardedParameter(label)))
  const low = dice.keep === 'all' ? dice.count : 1
  const high = dice.keep === 'all' ? dice.count * dice.sides : dice.sides
  const kind = p.oneOf(r.kind, ['yes-no', 'meaning', 'event'], label)
  const chaosCoupled = p.bool(r.chaosCoupled, label)
  const likelihood = p.nullable(r.likelihood, (v, l) => {
    const a = p.record(v, ['tiers', 'defaultTierKey'], l)
    const tiers = p.list(a.tiers, l, (v, l) => {
      const t = p.record(v, ['tierKey', 'label', 'yesAtOrAbove', 'yesButBand', 'noButBand'], l)
      const yesAtOrAbove = p.integer(t.yesAtOrAbove, l, low, high)
      return { tierKey: p.key(t.tierKey, l), label: p.text(t.label, l, 300), yesAtOrAbove,
        yesButBand: p.integer(t.yesButBand, l, 0, high - yesAtOrAbove + 1),
        noButBand: p.integer(t.noButBand, l, 0, yesAtOrAbove - low) }
    }, 100, 1)
    p.unique(tiers.map(t => t.tierKey), l)
    const defaultTierKey = p.key(a.defaultTierKey, l); p.known(defaultTierKey, tiers.map(t => t.tierKey), l)
    return { tiers, defaultTierKey }
  }, label)
  const entries = p.nullable(r.entries, (v, l) => p.list(v, l, (v, l) => {
    const e = p.record(v, ['entryKey', 'weight', 'text', 'tags'], l)
    return { entryKey: p.key(e.entryKey, l), weight: p.integer(e.weight, l, 1, 1000), text: p.text(e.text, l), tags: p.texts(e.tags, l, 100) }
  }, 1000, 4), label)
  if ((kind === 'yes-no') !== (likelihood !== null) || (kind === 'yes-no') !== (entries === null)) p.fail(((sfForwardedP08) => new SfForwardedCopy("/source_7c5313076032bddcf808dc39",`${sfForwardedP08}: Oracle kind 字段组合无效`,{p0:sfForwardedP08}))(sfForwardedParameter(label)))
  if (entries) {
    p.unique(entries.map(e => e.entryKey), label)
    if (entries.reduce((sum, e) => sum + e.weight, 0) > 100_000) p.fail(((sfForwardedP09) => new SfForwardedCopy("/source_f2708a586f6f5871f076c8d0",`${sfForwardedP09}: Oracle 总权重超过100000`,{p0:sfForwardedP09}))(sfForwardedParameter(label)))
  }
  const i = p.record(r.interpretation, ['mustRespect', 'forbiddenScopes', 'maxNewEntities'], label)
  const forbiddenScopes = p.unique(p.list(i.forbiddenScopes, label, (v, l) => p.oneOf(v, ['world-fact', 'rule-change', 'player-decision', 'retcon'], l), 4, 4), label)
  const tests = p.list(r.tests, label, (v, l) => {
    const t = p.record(v, ['testKey', 'seed', 'nonce', 'chaosValue', 'likelihoodTierKey', 'expectedRawResult', 'expectedEntryKey'], l)
    const chaosValue = p.nullable(t.chaosValue, (v, l) => p.integer(v, l, 1, 9), l)
    const likelihoodTierKey = p.nullable(t.likelihoodTierKey, p.key, l)
    const expectedRawResult = p.nullable(t.expectedRawResult, (v, l) => p.oneOf(v, ['yes', 'yes-but', 'no-but', 'no'], l), l)
    const expectedEntryKey = p.nullable(t.expectedEntryKey, p.key, l)
    if (chaosCoupled !== (chaosValue !== null)) p.fail(((sfForwardedP010) => new SfForwardedCopy("/source_fbb11fd14094ad39a84b3503",`${sfForwardedP010}: chaosValue 与 chaosCoupled 不匹配`,{p0:sfForwardedP010}))(sfForwardedParameter(l)))
    if (kind === 'yes-no') {
      if (likelihoodTierKey === null || expectedRawResult === null || expectedEntryKey !== null) p.fail(((sfForwardedP011) => new SfForwardedCopy("/source_c54b92445037c136d1cfafc4",`${sfForwardedP011}: yes-no 测试字段无效`,{p0:sfForwardedP011}))(sfForwardedParameter(l)))
      p.known(likelihoodTierKey, likelihood?.tiers.map(t => t.tierKey) ?? [], l)
    } else {
      if (likelihoodTierKey !== null || expectedRawResult !== null || expectedEntryKey === null) p.fail(((sfForwardedP012) => new SfForwardedCopy("/source_2dfc4061d81e47a1054cd5ed",`${sfForwardedP012}: entry 测试字段无效`,{p0:sfForwardedP012}))(sfForwardedParameter(l)))
      p.known(expectedEntryKey, entries?.map(e => e.entryKey) ?? [], l)
    }
    return { testKey: p.key(t.testKey, l), seed: p.text(t.seed, l, 2000), nonce: p.text(t.nonce, l, 2000), chaosValue, likelihoodTierKey, expectedRawResult, expectedEntryKey }
  }, 1000, 1)
  p.unique(tests.map(t => t.testKey), label)
  return { oracleKey: p.key(r.oracleKey, label), title: p.text(r.title, label, 300), kind, diceModelKey,
    audience: p.oneOf(r.audience, ['gm-only', 'party', 'public'], label), chaosCoupled, likelihood, entries,
    interpretation: { mustRespect: p.texts(i.mustRespect, label, 100, 1), forbiddenScopes, maxNewEntities: p.integer(i.maxNewEntities, label, 0, 3) },
    tests, sourceRefs: p.keys(r.sourceRefs, label, 100, 1) }
}
export function parseTtrpgOpenGenericCheckV1(value: unknown, label: string | ProjectCopyFragment, rule: RulePackV1): TtrpgOpenGenericCheckV1 {
  const r = p.record(value, ['checkKey', 'title', 'actorAttributeKey', 'diceModelKey', 'difficulty', 'preconditions', 'targetKinds', 'effectPlanByDegree', 'riskFactRefs', 'resourceCosts', 'timeCostWorldTurns', 'audience', 'sourceRefs'], label)
  const checkKey = p.key(r.checkKey, label)
  const actorAttributeKey = p.key(r.actorAttributeKey, label)
  const diceModelKey = p.key(r.diceModelKey, label)
  p.known(actorAttributeKey, rule.attributes.map(a => a.key), label)
  p.known(diceModelKey, rule.diceModels.map(d => d.key), label)
  // The common check is the frozen resolver authority; no implicit resolver is invented.
  const check = rule.checks.find(c => c.key === checkKey)
  if (!check || !check.attributeKeys.includes(actorAttributeKey) || check.diceModelKey !== diceModelKey) return p.fail(((sfForwardedP013) => new SfForwardedCopy("/source_0b70b4eca082dbb5ab9823a0",`${sfForwardedP013}: 必须绑定相同 check/attribute/dice`,{p0:sfForwardedP013}))(sfForwardedParameter(label)))
  const difficulty = p.number(r.difficulty, label, -1000, 1000)
  if (!('targetMode' in check)) {
    if (check.resolver.mode === 'opposed') p.fail(((sfForwardedP014) => new SfForwardedCopy("/source_6bc56c3b69ca5aefdea19cf7",`${sfForwardedP014}: 不支持的 generic resolver`,{p0:sfForwardedP014}))(sfForwardedParameter(label)))
    if (check.resolver.mode === 'roll-under') p.integer(difficulty, label, 1, 100)
    if (check.resolver.mode === 'success-pool') p.integer(difficulty, label, 1, 100)
  }
  const d = p.record(r.effectPlanByDegree, p.DEGREES, diagnosticParts([label, '.effectPlanByDegree']))
  const degree = (k: string) => p.nullable(d[k], p.key, diagnosticParts([label, '.', k]))
  const resourceCosts = p.list(r.resourceCosts, label, (v, l) => {
    const c = p.record(v, ['resourceKey', 'amount'], l); const resourceKey = p.key(c.resourceKey, l)
    p.known(resourceKey, rule.resources.map(r => r.key), l)
    return { resourceKey, amount: p.integer(c.amount, l) }
  }, 16)
  p.unique(resourceCosts.map(c => c.resourceKey), label)
  return { checkKey, title: p.text(r.title, label, 300), actorAttributeKey, diceModelKey, difficulty,
    preconditions: p.list(r.preconditions, label, parsePredicate, 32),
    targetKinds: p.unique(p.list(r.targetKinds, label, (v, l) => p.oneOf(v, ['self', 'actor', 'location', 'item'], l), 4, 1), label),
    effectPlanByDegree: { 'critical-success': degree('critical-success'), 'extreme-success': degree('extreme-success'), 'hard-success': degree('hard-success'), success: degree('success'), 'partial-success': degree('partial-success'), failure: degree('failure'), 'critical-failure': degree('critical-failure') },
    riskFactRefs: p.keys(r.riskFactRefs, label), resourceCosts, timeCostWorldTurns: p.integer(r.timeCostWorldTurns, label, 0, 10),
    audience: p.effectAudience(r.audience, label), sourceRefs: p.keys(r.sourceRefs, label, 100, 1) }
}
function timePolicy(value: unknown): TtrpgOpenTimePolicyV1 {
  const l = 'timePolicy'
  const r = p.record(value, ['existingAction', 'genericCheck', 'noRoll', 'outOfCharacter', 'view', 'rulesQuestion', 'preflight', 'oracleConsultation', 'actionOverrides'], l)
  const actionOverrides = p.list(r.actionOverrides, l, (v, l) => {
    const a = p.record(v, ['actionKey', 'timeCostWorldTurns'], l)
    return { actionKey: p.key(a.actionKey, l), timeCostWorldTurns: p.integer(a.timeCostWorldTurns, l, 0, 10) }
  })
  p.unique(actionOverrides.map(a => a.actionKey), l)
  return { existingAction: p.integer(r.existingAction, l, 0, 10), genericCheck: p.integer(r.genericCheck, l, 0, 10), noRoll: p.integer(r.noRoll, l, 0, 10),
    outOfCharacter: p.literal(r.outOfCharacter, 0, l), view: p.literal(r.view, 0, l), rulesQuestion: p.literal(r.rulesQuestion, 0, l),
    preflight: p.literal(r.preflight, 0, l), oracleConsultation: p.literal(r.oracleConsultation, 0, l), actionOverrides }
}
export function parseRulePackV2(input: unknown): RulePackV2 {
  const raw = p.json(input),hasInteractions = Object.prototype.hasOwnProperty.call(p.object(raw,'rulePackV2'),'interactionBindings')
  const root = p.record(raw, [...MECHANICAL_FIELDS, ...OPEN_FIELDS,...(hasInteractions ? ['interactionBindings'] : [])], 'rulePackV2')
  p.literal(root.version, 2, 'rulePackV2.version'); p.literal(root.runFormat, 'open', 'rulePackV2.runFormat')
  const core = parseRulePackV1(mechanicalInput(root))
  createTtrpgOpenUsagePoolsV1(core.actions)
  const interactionBindings = hasInteractions ? p.list(root.interactionBindings,new SfForwardedCopy3("/source_62e783d816dc96a71068efd1",'interaction bindings'),parseTtrpgOpenInteractionBindingV1,100) : undefined
  if (interactionBindings) { p.unique(interactionBindings.map(b => b.interactionKey),new SfForwardedCopy2("/source_668294cbdbb8cdb7baa8f01f",'interaction keys'));for (const binding of interactionBindings) assertTtrpgOpenInteractionActionV1(binding,core) }
  const oracles = p.list(root.oracles, 'oracles', (v, l) => oracle(v, l, core), 100, 1)
  const policies = p.list(root.factPolicy, 'factPolicy', parseTtrpgOpenFactPolicyV1, 12, 12)
  p.unique(policies.map(f => f.predicateKey), 'factPolicy')
  for (const f of policies) for (const other of f.mutuallyExclusiveWith) {
    if (!policies.find(p => p.predicateKey === other)?.mutuallyExclusiveWith.includes(f.predicateKey)) p.fail(new SfForwardedCopy("/source_e32f81aee7e01b4356470482",'factPolicy: 互斥必须对称'))
  }
  const genericChecks = p.list(root.genericChecks, 'genericChecks', (v, l) => parseTtrpgOpenGenericCheckV1(v, l, core))
  const socialTierMappings = p.list(root.socialTierMappings, 'socialTierMappings', (v, l): TtrpgOpenSocialTierMappingV1 => {
    const r = p.record(v, ['mappingKey', 'balanceKey', 'oracleKey', 'ranges', 'defaultTierKey'], l)
    const oracleKey = p.key(r.oracleKey, l); const table = oracles.find(o => o.oracleKey === oracleKey)
    if (!table?.likelihood) return p.fail(((sfForwardedP015) => new SfForwardedCopy("/source_1a1b7bd90482c9cba81e6d72",`${sfForwardedP015}: 必须引用 yes-no Oracle`,{p0:sfForwardedP015}))(sfForwardedParameter(l)))
    const ranges = p.list(r.ranges, l, (v, l) => {
      const a = p.record(v, ['minimum', 'maximum', 'minimumInclusive', 'maximumInclusive', 'tierKey'], l)
      const range = { minimum: p.number(a.minimum, l), maximum: p.number(a.maximum, l),
        minimumInclusive: p.bool(a.minimumInclusive, l), maximumInclusive: p.bool(a.maximumInclusive, l), tierKey: p.key(a.tierKey, l) }
      if (range.minimum > range.maximum || (range.minimum === range.maximum && !(range.minimumInclusive && range.maximumInclusive))) p.fail(((sfForwardedP016) => new SfForwardedCopy("/source_422bb6d9ff74f0daf89e95b7",`${sfForwardedP016}: 空区间`,{p0:sfForwardedP016}))(sfForwardedParameter(l)))
      p.known(range.tierKey, table.likelihood?.tiers.map(t => t.tierKey) ?? [], l)
      return range
    }, 100)
    const sorted = [...ranges].sort((a, b) => a.minimum - b.minimum)
    for (let i = 1; i < sorted.length; i++) {
      const a = sorted[i - 1], b = sorted[i]
      if (b.minimum < a.maximum || (b.minimum === a.maximum && b.minimumInclusive && a.maximumInclusive)) p.fail(((sfForwardedP017) => new SfForwardedCopy("/source_9b56aed3f6c1dee5a3fce04e",`${sfForwardedP017}: 社会区间重叠`,{p0:sfForwardedP017}))(sfForwardedParameter(l)))
    }
    const defaultTierKey = p.key(r.defaultTierKey, l); p.known(defaultTierKey, table.likelihood.tiers.map(t => t.tierKey), l)
    return { mappingKey: p.key(r.mappingKey, l), balanceKey: p.key(r.balanceKey, l), oracleKey, ranges, defaultTierKey }
  })
  const time = timePolicy(root.timePolicy)
  for (const a of time.actionOverrides) p.known(a.actionKey, core.actions.map(a => a.key), 'timePolicy.actionOverrides')
  p.unique(oracles.map(o => o.oracleKey), 'oracles')
  p.unique(genericChecks.map(c => c.checkKey), 'genericChecks')
  p.unique(socialTierMappings.map(m => m.mappingKey), 'socialTierMappings')
  return { ...core, version: 2, runFormat: 'open',...(interactionBindings ? { interactionBindings } : {}),oracles, factPolicy: policies, genericChecks, socialTierMappings, timePolicy: time }
}

/** A transient algorithm input only. Never use this projection for release identity/hash. */
export function projectTtrpgRulePackMechanicalCoreV1(rule: RulePackV2): RulePackV1 {
  const validated = parseRulePackV2(rule)
  return parseRulePackV1(mechanicalInput(p.object(validated, 'rulePackV2')))
}
