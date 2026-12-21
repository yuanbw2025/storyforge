import { projectCopyParts as diagnosticParts } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import type {
  TtrpgFrozenWorldPredicateIndexV1,
  TtrpgOpenAudience,
  TtrpgOpenFactKind,
  TtrpgOpenFactOwner,
  TtrpgOpenFactPolicyV1,
  TtrpgOpenFactPredicate,
  TtrpgOpenScalar,
  TtrpgPredicateV1,
  RulePackV2,
} from './open-contract'
import { OPEN_FACT_PREDICATES } from './open-contract'
import { parseTtrpgPredicateV1 } from './predicate'
import * as p from './open-contract-parse'

export type TtrpgFactLayerV1 = 'world' | 'authored' | 'session'
export type TtrpgSessionFactOriginV1 =
  'oracle' | 'ai-improv' | 'player-declared' | 'rule-outcome'

export interface TtrpgSessionFactV1 {
  factKey: string
  layer: Extract<TtrpgFactLayerV1, 'session'>
  kind: TtrpgOpenFactKind
  subjectRef: string
  predicateKey: TtrpgOpenFactPredicate
  objectRef: string | null
  canonicalValue: TtrpgOpenScalar
  detail: string
  origin: TtrpgSessionFactOriginV1
  originEventSequence: number
  originRef: string | null
  sourceFactRefs: string[]
  sourceEventRefs: string[]
  audience: TtrpgOpenAudience
  knownBy: string[]
  supersedes: string | null
  supersedeReason: string | null
  retired: boolean
  retiredAtSequence: number | null
}

export interface TtrpgSessionFactSourceEventV1 {
  eventRef: string
  facts: TtrpgSessionFactV1[]
  audience: TtrpgOpenAudience | null
  knownBy: string[]
  kind: 'ordinary' | 'reveal' | 'discovery'
}

export interface TtrpgSessionFactGateFailureV1 {
  gate: 'F1' | 'F2' | 'F3' | 'F4'
  reason: string
  against: string | null
}

export interface TtrpgSessionFactGateResultV1 {
  passed: true
  f1: { passed: true }
  f2: { passed: true }
  f3: { passed: true }
  f4: { passed: true }
  failures: []
}

export interface TtrpgSessionFactGateInputV1 {
  fact: TtrpgSessionFactV1
  frozenWorldPredicateIndex: TtrpgFrozenWorldPredicateIndexV1
  canonInvariantPredicates?: readonly TtrpgPredicateV1[]
  existingFacts?: readonly TtrpgSessionFactV1[]
  sourceFacts?: readonly TtrpgSessionFactV1[]
  sourceEvents?: readonly TtrpgSessionFactSourceEventV1[] | Readonly<Record<string, TtrpgSessionFactSourceEventV1>>
  factPolicy?: readonly TtrpgOpenFactPolicyV1[]
  rulePack?: RulePackV2
  effectLedgerStoryFacts?: Readonly<Record<string, TtrpgOpenScalar | null>>
  /** Deterministically resolved from frozen product entity bindings, never model claims. */
  knownEntityRefs?: readonly string[]
  revealEvents?: readonly TtrpgSessionFactSourceEventV1[]
}

const FACT_FIELDS = [
  'factKey', 'layer', 'kind', 'subjectRef', 'predicateKey', 'objectRef',
  'canonicalValue', 'detail', 'origin', 'originEventSequence', 'originRef',
  'sourceFactRefs', 'sourceEventRefs', 'audience', 'knownBy', 'supersedes',
  'supersedeReason', 'retired', 'retiredAtSequence',
] as const
const SOURCE_EVENT_FIELDS = ['eventRef', 'facts', 'audience', 'knownBy', 'kind'] as const
const MUTUALLY_EXCLUSIVE = new Map<TtrpgOpenFactPredicate, readonly TtrpgOpenFactPredicate[]>([
  ['open', ['blocked']],
  ['blocked', ['open']],
  ['allied-with', ['hostile-to']],
  ['hostile-to', ['allied-with']],
])
const SECRET_RANK: Record<TtrpgOpenAudience, number> = {
  public: 0,
  party: 1,
  private: 2,
  'gm-only': 3,
}

function fail(message: string | SfProjectCopyFragment): never {
  return p.fail(((sfForwardedP0) => new SfForwardedCopy("/source_14a56f2125099b09d1a374b6",`[ttrpg-session-facts] ${sfForwardedP0}`,{p0:sfForwardedP0}))(sfCopyParameter(message)))
}

function assertNonEmptyRef(value: unknown, label: string | SfProjectCopyFragment): string {
  return p.key(value, label)
}

function parseCanonicalValue(value: unknown, label: string | SfProjectCopyFragment): TtrpgOpenScalar {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return p.number(value, label)
  return p.text(value, label, 2_000)
}

function parseFact(value: unknown, label: string | SfProjectCopyFragment): TtrpgSessionFactV1 {
  const row = p.record(value, FACT_FIELDS, label)
  const predicateKey = p.oneOf(row.predicateKey, OPEN_FACT_PREDICATES, diagnosticParts([label, '.predicateKey']))
  const knownBy = p.keys(row.knownBy, diagnosticParts([label, '.knownBy']), 100, 0)
  const audience = p.oneOf(row.audience, ['gm-only', 'party', 'private', 'public'], diagnosticParts([label, '.audience']))
  if (audience === 'private' && knownBy.length === 0) fail(((sfDetailP0)=>new SfProjectCopyText("/source_9dc5aa685f0162ec9e5238fa",`${sfDetailP0}.private 事实必须有knownBy`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  const retired = p.bool(row.retired, diagnosticParts([label, '.retired']))
  const retiredAtSequence = p.nullable(row.retiredAtSequence, (candidate, nestedLabel) =>
    p.integer(candidate, nestedLabel, 0), diagnosticParts([label, '.retiredAtSequence']))
  if (retired !== (retiredAtSequence !== null)) fail(((sfDetailP02)=>new SfProjectCopyText("/source_01521f24dcf143c2155512ef",`${sfDetailP02}.retired 与 retiredAtSequence 不一致`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  const supersedes = p.nullable(row.supersedes, p.key, diagnosticParts([label, '.supersedes']))
  const supersedeReason = p.nullable(row.supersedeReason, (candidate, nestedLabel) =>
    p.text(candidate, nestedLabel, 1_000), diagnosticParts([label, '.supersedeReason']))
  if ((supersedes === null) !== (supersedeReason === null)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b99ec6af1992e9f21223a982",`${sfDetailP03}.supersedes 必须配套 supersedeReason`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return {
    factKey: assertNonEmptyRef(row.factKey, diagnosticParts([label, '.factKey'])),
    layer: p.literal(row.layer, 'session', diagnosticParts([label, '.layer'])),
    kind: p.oneOf(row.kind, ['entity', 'relation', 'state', 'event-truth', 'location', 'item'], diagnosticParts([label, '.kind'])),
    subjectRef: assertNonEmptyRef(row.subjectRef, diagnosticParts([label, '.subjectRef'])),
    predicateKey,
    objectRef: p.nullable(row.objectRef, assertNonEmptyRef, diagnosticParts([label, '.objectRef'])),
    canonicalValue: parseCanonicalValue(row.canonicalValue, sfCopyPath(["",".canonicalValue"],[sfCopyParameter(label)])),
    detail: p.text(row.detail, diagnosticParts([label, '.detail']), 4_000),
    origin: p.oneOf(row.origin, ['oracle', 'ai-improv', 'player-declared', 'rule-outcome'], diagnosticParts([label, '.origin'])),
    originEventSequence: p.integer(row.originEventSequence, diagnosticParts([label, '.originEventSequence'])),
    originRef: p.nullable(row.originRef, p.key, diagnosticParts([label, '.originRef'])),
    sourceFactRefs: p.keys(row.sourceFactRefs, diagnosticParts([label, '.sourceFactRefs']), 100, 0),
    sourceEventRefs: p.keys(row.sourceEventRefs, diagnosticParts([label, '.sourceEventRefs']), 100, 0),
    audience,
    knownBy,
    supersedes,
    supersedeReason,
    retired,
    retiredAtSequence,
  }
}

function parseSourceEvent(value: unknown, label: string): TtrpgSessionFactSourceEventV1 {
  const row = p.record(value, SOURCE_EVENT_FIELDS, label)
  return {
    eventRef: p.key(row.eventRef, `${label}.eventRef`),
    facts: p.list(row.facts, `${label}.facts`, parseFact, 500, 0),
    audience: p.nullable(row.audience, (candidate, nestedLabel) =>
      p.oneOf(candidate, ['gm-only', 'party', 'private', 'public'], nestedLabel), `${label}.audience`),
    knownBy: p.keys(row.knownBy, `${label}.knownBy`, 100, 0),
    kind: p.oneOf(row.kind, ['ordinary', 'reveal', 'discovery'], `${label}.kind`),
  }
}

export function parseTtrpgSessionFactV1(value: unknown): TtrpgSessionFactV1 {
  return parseFact(p.json(value), 'sessionFact')
}

export function parseTtrpgSessionFactSourceEventV1(value: unknown): TtrpgSessionFactSourceEventV1 {
  return parseSourceEvent(p.json(value), 'sourceEvent')
}

export function createTtrpgSessionFactKeyV1(input: {
  subjectRef: string
  predicateKey: TtrpgOpenFactPredicate
  baseSequence: number
}): string {
  const subjectRef = assertNonEmptyRef(input.subjectRef, 'subjectRef')
  const predicateKey = p.oneOf(input.predicateKey, OPEN_FACT_PREDICATES, 'predicateKey')
  const baseSequence = p.integer(input.baseSequence, 'baseSequence')
  const candidate = `fact.${subjectRef}.${predicateKey}.${baseSequence}`
  return candidate.length <= 200
    ? candidate
    : `fact.${subjectRef.slice(0, 16)}.${predicateKey}.${baseSequence}`
}

function cloneFact(fact: TtrpgSessionFactV1): TtrpgSessionFactV1 {
  return {
    ...fact,
    sourceFactRefs: [...fact.sourceFactRefs],
    sourceEventRefs: [...fact.sourceEventRefs],
    knownBy: [...fact.knownBy],
  }
}

function activeFacts(facts: readonly TtrpgSessionFactV1[]): TtrpgSessionFactV1[] {
  return facts.filter(fact => !fact.retired).map(cloneFact)
}

function sourceEvents(input: TtrpgSessionFactGateInputV1): TtrpgSessionFactSourceEventV1[] {
  const values = input.sourceEvents == null
    ? []
    : Array.isArray(input.sourceEvents)
      ? input.sourceEvents
      : Object.values(input.sourceEvents)
  return [...values, ...(input.revealEvents ?? [])].map((event, index) =>
    parseSourceEvent(event, `sourceEvents[${index}]`))
}

function sourceFacts(input: TtrpgSessionFactGateInputV1): TtrpgSessionFactV1[] {
  return [
    ...(input.existingFacts ?? []),
    ...(input.sourceFacts ?? []),
    ...input.frozenWorldPredicateIndex.entries.map(entry => ({
      factKey: entry.factKey,
      layer: 'session' as const,
      kind: 'entity' as const,
      subjectRef: entry.subjectRef,
      predicateKey: entry.predicateKey,
      objectRef: entry.objectRef,
      canonicalValue: entry.canonicalValue,
      detail: '冻结来源事实',
      origin: 'rule-outcome' as const,
      originEventSequence: 0,
      originRef: null,
      sourceFactRefs: [],
      sourceEventRefs: [],
      audience: entry.audience,
      knownBy: entry.knownByActorKeys,
      supersedes: null,
      supersedeReason: null,
      retired: false,
      retiredAtSequence: null,
    })),
  ].map(parseTtrpgSessionFactV1)
}

function slotEqual(left: TtrpgSessionFactV1, right: TtrpgSessionFactV1): boolean {
  if (left.predicateKey !== right.predicateKey || left.subjectRef !== right.subjectRef) return false
  if (['knows', 'owes', 'promised', 'damaged'].includes(left.predicateKey)) {
    return left.objectRef === right.objectRef
  }
  return true
}

function pairEqual(left: TtrpgSessionFactV1, right: TtrpgSessionFactV1): boolean {
  return left.subjectRef === right.subjectRef && left.objectRef === right.objectRef
}

export function ttrpgSessionFactsConflictV1(left: TtrpgSessionFactV1, right: TtrpgSessionFactV1): boolean {
  if (left.retired || right.retired) return false
  if (left.predicateKey === 'owns' && right.predicateKey === 'owns') {
    return left.objectRef !== null && left.objectRef === right.objectRef && left.subjectRef !== right.subjectRef
  }
  if (left.predicateKey === 'located-at' && right.predicateKey === 'located-at') {
    return left.subjectRef === right.subjectRef && left.objectRef !== right.objectRef
  }
  if (left.predicateKey === 'exists' && right.predicateKey === 'exists') {
    return left.subjectRef === right.subjectRef && left.canonicalValue !== right.canonicalValue
  }
  if (left.predicateKey === 'exists' && right.predicateKey === 'destroyed'
    || left.predicateKey === 'destroyed' && right.predicateKey === 'exists') {
    const exists = left.predicateKey === 'exists' ? left : right
    const destroyed = left.predicateKey === 'destroyed' ? left : right
    return exists.subjectRef === destroyed.subjectRef
      && exists.canonicalValue === true && destroyed.canonicalValue === true
  }
  if (MUTUALLY_EXCLUSIVE.get(left.predicateKey)?.includes(right.predicateKey)
    && pairEqual(left, right)
    && left.canonicalValue === true && right.canonicalValue === true) return true
  if (left.predicateKey === 'knows' && right.predicateKey === 'knows' && pairEqual(left, right)
    && typeof left.canonicalValue === 'boolean' && typeof right.canonicalValue === 'boolean') {
    return left.canonicalValue !== right.canonicalValue
  }
  if (['knows', 'owes', 'promised', 'damaged'].includes(left.predicateKey)
    || ['knows', 'owes', 'promised', 'damaged'].includes(right.predicateKey)) return false
  if (left.predicateKey === right.predicateKey && slotEqual(left, right)) {
    const oneValue = left.canonicalValue
    const otherValue = right.canonicalValue
    return oneValue !== otherValue
  }
  return false
}

function parsePolicy(
  input: TtrpgSessionFactGateInputV1,
  predicateKey: TtrpgOpenFactPredicate,
): TtrpgOpenFactPolicyV1 | null {
  return input.factPolicy?.find(policy => policy.predicateKey === predicateKey)
    ?? input.rulePack?.factPolicy.find(policy => policy.predicateKey === predicateKey)
    ?? null
}

function assertPolicyValueType(fact: TtrpgSessionFactV1, policy: TtrpgOpenFactPolicyV1): void {
  const valid = policy.valueType === 'boolean'
    ? typeof fact.canonicalValue === 'boolean'
    : policy.valueType === 'number'
      ? typeof fact.canonicalValue === 'number'
      : typeof fact.canonicalValue === 'string'
  if (!valid) fail(((sfDetailP04)=>new SfProjectCopyText("/source_72a3d62100a59b815b578217",`authority-conflict:value-type:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(fact.predicateKey)))
  if (policy.valueType === 'entity-ref' && fact.objectRef === null) {
    fail(((sfDetailP05)=>new SfProjectCopyText("/source_8ebdf5c7d58f5a0c8a857dbb",`authority-conflict:object-ref:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(fact.predicateKey)))
  }
}

function assertFactPolicy(input: TtrpgSessionFactGateInputV1): void {
  const policy = parsePolicy(input, input.fact.predicateKey)
  if (!policy) return
  if (!policy.allowedKinds.includes(input.fact.kind)) fail(new SfProjectCopyText("/source_64edd511a0cceb77ceed4087",'authority-conflict:kind-not-allowed'))
  if (!policy.allowNewSubjects) {
    const known = new Set([
      ...(input.knownEntityRefs ?? []),
      ...input.frozenWorldPredicateIndex.entries.flatMap(entry => [entry.subjectRef, entry.objectRef]),
      ...(input.existingFacts ?? []).flatMap(fact => [fact.subjectRef, fact.objectRef]),
    ])
    if (!known.has(input.fact.subjectRef) || (input.fact.objectRef !== null && !known.has(input.fact.objectRef))) {
      fail(new SfProjectCopyText("/source_e31b11a7210d1c107a1b6d69",'authority-conflict:new-subject'))
    }
  }
  const owner = policy.authority.session
  if (owner !== null && owner !== 'semantic-fact') fail(((sfDetailP06)=>new SfProjectCopyText("/source_2674c4547e2a834b74e9e38c",`authority-conflict:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(owner)))
  assertPolicyValueType(input.fact, policy)
}

function assertNotStoryFactOwner(input: TtrpgSessionFactGateInputV1): void {
  const keys = input.effectLedgerStoryFacts ? Object.keys(input.effectLedgerStoryFacts) : []
  if (keys.includes(input.fact.factKey) || keys.includes(input.fact.subjectRef)) {
    fail(new SfProjectCopyText("/source_5d9305f3b68b5f64c57c8b0a",'authority-conflict:storyFacts 与 session-fact 双写'))
  }
}

function assertF1(input: TtrpgSessionFactGateInputV1): void {
  const fact = input.fact
  const frozen = input.frozenWorldPredicateIndex.entries
    .filter(entry => entry.authority === 'invariant')
  const frozenFacts = frozen.map(entry => ({
    ...fact,
    factKey: entry.factKey,
    subjectRef: entry.subjectRef,
    predicateKey: entry.predicateKey,
    objectRef: entry.objectRef,
    audience: entry.audience,
    knownBy: entry.knownByActorKeys,
    canonicalValue: entry.canonicalValue,
  }))
  for (const existing of frozenFacts) {
    if (ttrpgSessionFactsConflictV1(fact, existing)) fail(((sfDetailP07,sfDetailP1)=>new SfProjectCopyText("/source_2dc26a86e40541bcdd78e72a",`F1: ${sfDetailP07}:${sfDetailP1}`,{p0:sfDetailP07,p1:sfDetailP1}))(sfCopyParameter(existing.factKey),sfCopyParameter(input.frozenWorldPredicateIndex.worldReleaseHash)))
  }
}

function predicateLeaves(predicate: TtrpgPredicateV1): TtrpgPredicateV1[] {
  if (predicate.op === 'all' || predicate.op === 'any') return predicate.of.flatMap(predicateLeaves)
  if (predicate.op === 'not') return predicateLeaves(predicate.of)
  return [predicate]
}

function assertF2(input: TtrpgSessionFactGateInputV1): void {
  for (const candidate of input.canonInvariantPredicates ?? []) {
    const parsed = parseTtrpgPredicateV1(candidate)
    for (const leaf of predicateLeaves(parsed)) {
      if (leaf.op !== 'world-fact') continue
      const invariant: TtrpgSessionFactV1 = {
        ...input.fact,
        predicateKey: leaf.predicateKey,
        subjectRef: leaf.subjectRef,
        objectRef: leaf.objectRef,
        canonicalValue: leaf.value ?? true,
      }
      if (ttrpgSessionFactsConflictV1(input.fact, invariant)) fail(`F2:${leaf.op}:${leaf.subjectRef}:${leaf.predicateKey}`)
    }
  }
}

function assertF3(input: TtrpgSessionFactGateInputV1): void {
  const existing = activeFacts(input.existingFacts ?? [])
  if (input.fact.supersedes !== null) {
    const target = existing.find(fact => fact.factKey === input.fact.supersedes)
    if (!target) fail('F3:supersedes-target-missing')
    if (!slotEqual(input.fact, target) && !(input.fact.predicateKey === 'owns' && target.predicateKey === 'owns'
      && input.fact.objectRef === target.objectRef)) fail('F3:supersedes-slot-mismatch')
  }
  const conflict = existing.find(existingFact => existingFact.factKey !== input.fact.supersedes && ttrpgSessionFactsConflictV1(input.fact, existingFact))
  if (conflict) fail(((sfDetailP08)=>new SfProjectCopyText("/source_469db0b5df302c23407336a2",`F3:${sfDetailP08}:需要supersedes`,{p0:sfDetailP08}))(sfCopyParameter(conflict.factKey)))
}

function eventFacts(event: TtrpgSessionFactSourceEventV1): TtrpgSessionFactV1[] {
  return event.facts.map(parseTtrpgSessionFactV1)
}

interface ResolvedSourceV1 {
  audience: TtrpgOpenAudience
  knownBy: string[]
  event: TtrpgSessionFactSourceEventV1 | null
}

function assertF4(input: TtrpgSessionFactGateInputV1): void {
  const fact = input.fact
  if (fact.sourceFactRefs.length === 0 && fact.sourceEventRefs.length === 0) fail(new SfProjectCopyText("/source_7e39430a02a86acc9266d8ce",'F4:缺少显式来源'))
  const availableFacts = sourceFacts(input)
  const factsByKey = new Map(availableFacts.map(source => [source.factKey, source]))
  const eventsByRef = new Map(sourceEvents(input).map(event => [event.eventRef, event]))
  const resolved: ResolvedSourceV1[] = []
  for (const factRef of fact.sourceFactRefs) {
    const source = factsByKey.get(factRef)
    if (!source) fail(((sfDetailP09)=>new SfProjectCopyText("/source_374104ca78721000082cac40",`F4:sourceFactRef不可解析:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(factRef)))
    resolved.push({ audience: source.audience, knownBy: source.knownBy, event: null })
  }
  for (const eventRef of fact.sourceEventRefs) {
    const event = eventsByRef.get(eventRef)
    if (!event) fail(((sfDetailP010)=>new SfProjectCopyText("/source_65e87df751fbaf8d89b95c5f",`F4:sourceEventRef不可解析:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(eventRef)))
    const contained = eventFacts(event)
    if (contained.length === 0 && event.audience === null) fail(((sfDetailP011)=>new SfProjectCopyText("/source_9f8a8fa53ca86d342753d398",`F4:sourceEvent无事实:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(eventRef)))
    for (const source of contained) {
      resolved.push({ audience: source.audience, knownBy: source.knownBy, event })
    }
    if (event.audience !== null) resolved.push({ audience: event.audience, knownBy: event.knownBy, event })
  }
  if (resolved.length === 0) fail(new SfProjectCopyText("/source_ddbb8d9c61c18123288d9d3b",'F4:来源为空'))
  const maxSource = resolved.reduce((maximum, source) =>
    Math.max(maximum, SECRET_RANK[source.audience]), 0)
  const reveal = resolved.find(source =>
    source.event !== null
      && (source.event.kind === 'reveal' || source.event.kind === 'discovery')
      && source.event.audience !== null)
  const effectiveMaxSource = reveal ? SECRET_RANK[reveal.event!.audience!] : maxSource
  if (SECRET_RANK[fact.audience] < effectiveMaxSource) fail(new SfProjectCopyText("/source_4603da65e32e553f46b278f6",'F4:密级降级'))
  if (reveal && fact.audience !== reveal.event!.audience) fail(new SfProjectCopyText("/source_4e5d8771ada06030a67d1e91",'F4:传播受众不匹配'))
  if (fact.audience === 'private' && fact.knownBy.length === 0) fail(new SfProjectCopyText("/source_0db1a8a19a1562494d20af3f",'F4:private缺少knownBy'))
  const privateSources = resolved.filter(source => source.audience === 'private')
  if (!reveal && fact.audience === 'private' && privateSources.length > 0) {
    const intersection = privateSources.reduce<string[] | null>((current, source) => {
      const next = new Set(source.knownBy)
      return current === null ? [...next] : current.filter(actorKey => next.has(actorKey))
    }, null) ?? []
    if (fact.knownBy.some(actorKey => !intersection.includes(actorKey))) fail(new SfProjectCopyText("/source_a74c78eab1d07c10de47baa1",'F4:private knownBy扩大'))
  }
  if (maxSource === SECRET_RANK.private && fact.audience === 'gm-only') return
  if (maxSource === SECRET_RANK.party && fact.audience === 'private' && fact.knownBy.length === 0) {
    fail(new SfProjectCopyText("/source_60c05496fa4ad3fcb1fdd5e1",'F4:party升级private必须明确knownBy'))
  }
}

export function assertTtrpgSessionFactGatesV1(
  input: TtrpgSessionFactGateInputV1,
): TtrpgSessionFactGateResultV1 {
  const fact = parseTtrpgSessionFactV1(input.fact)
  const normalizedInput = { ...input, fact }
  assertFactPolicy(normalizedInput)
  assertNotStoryFactOwner(normalizedInput)
  assertF1(normalizedInput)
  assertF2(normalizedInput)
  assertF3(normalizedInput)
  assertF4(normalizedInput)
  return {
    passed: true,
    f1: { passed: true },
    f2: { passed: true },
    f3: { passed: true },
    f4: { passed: true },
    failures: [],
  }
}

export function projectTtrpgSessionFactsV1(
  facts: readonly TtrpgSessionFactV1[],
  viewer?: { audience: TtrpgOpenAudience; actorKey?: string },
): TtrpgSessionFactV1[] {
  const parsed = facts.map(parseTtrpgSessionFactV1)
    .filter(fact => !fact.retired)
    .filter(fact => {
      if (!viewer) return true
      if (viewer.audience === 'gm-only') return true
      if (SECRET_RANK[fact.audience] > SECRET_RANK[viewer.audience]) return false
      return fact.audience !== 'private' || (viewer.actorKey !== undefined && fact.knownBy.includes(viewer.actorKey))
    })
    .sort((left, right) => left.factKey.localeCompare(right.factKey))
  return parsed.map(cloneFact)
}

export function retireTtrpgSessionFactV1(input: {
  fact: TtrpgSessionFactV1
  retiredAtSequence: number
}): TtrpgSessionFactV1 {
  const fact = parseTtrpgSessionFactV1(input.fact)
  const retiredAtSequence = p.integer(input.retiredAtSequence, 'retiredAtSequence')
  return { ...fact, retired: true, retiredAtSequence }
}

export type TtrpgSessionFactOwnerV1 = TtrpgOpenFactOwner
