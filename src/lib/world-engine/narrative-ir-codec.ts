import { ProjectCopyText as SfForwardedCopy, captureProjectCopyParameter as sfForwardedParameter } from "../../i18n/project-copy-value"
import {
  NARRATIVE_KINDS_V1, type EvidenceSpanV1, type NarrativeEnvelopeV1, type NarrativeIdentityAliasV1,
  type NarrativeIRBundleV1, type NarrativePayloadsV1, type NarrativeRecordV1, type NarrativeScopeV1,
  type SemanticKindV1, type SemanticRefV1, type TypedValueV1, type VisibilityV1,
} from '../types/narrative-ir'
import {
  arrayV1, assertNarrativeJsonV1, canonicalNarrativeJsonV1, compareUnicodeCodePointsV1, enumV1, hashV1, keyV1,
  narrativeFail, nullableV1, objectV1, pointerV1, textV1, uintV1, uniqueKeysV1, type DecoderV1,
} from './narrative-json'
import {
  narrativeOwnerKeyV1, narrativeResourceIdentitySpecV1, ownerDecoderV1, parseNarrativeSemanticIdV1, sourceIdentityDecoderV1,
} from './narrative-identity'
import { narrativeTimeDecoderV1, parseNarrativeTimeContextV1 } from './narrative-time'

const scopeDecoder = objectV1<NarrativeScopeV1>({
  owner: ownerDecoderV1, worldGroupKey: nullableV1(keyV1), branchKey: keyV1, revisionVectorHash: hashV1,
})
const visibilityDecoder = objectV1<VisibilityV1>({ class: enumV1(['public', 'restricted', 'author-only', 'unclassified']),
  audienceKeys: uniqueKeysV1, policyVersion: keyV1 })
const semanticIdDecoder: DecoderV1<string> = (value, path) => {
  const id = keyV1(value, path)
  parseNarrativeSemanticIdV1(id)
  return id
}
export const semanticRefDecoderV1 = <K extends SemanticKindV1>(kinds: readonly K[]): DecoderV1<SemanticRefV1<K>> => (value, path) => {
  // The kind check below already parses and validates the complete identity;
  // avoid decoding the same URI a second time for every edge.
  const ref = objectV1<SemanticRefV1<K>>({ kind: enumV1(kinds), semanticId: keyV1, revisionHash: hashV1 })(value, path)
  if (parseNarrativeSemanticIdV1(ref.semanticId).kind !== ref.kind) narrativeFail('ref-kind', new SfForwardedCopy("/source_4f314da2821cad84f34c5447",'引用 kind 与 semanticId 不一致'))
  return ref
}
const ref = semanticRefDecoderV1(NARRATIVE_KINDS_V1)
const entityRef = semanticRefDecoderV1(['entity'])
const eventRef = semanticRefDecoderV1(['event'])
const assertionRef = semanticRefDecoderV1(['assertion'])

/** Ordered values preserve order. Semantic reference collections elsewhere are
 * sets sorted by stable identity; neither uses labels or locale ordering. */
export const typedValueDecoderV1: DecoderV1<TypedValueV1> = (value, path) => {
  switch ((value as TypedValueV1 | null)?.kind) {
    case 'boolean': return objectV1<Extract<TypedValueV1, { kind: 'boolean' }>>({ kind: enumV1(['boolean']), value: (item, at) => {
      if (typeof item !== 'boolean') narrativeFail('shape', ((sfForwardedP0) => new SfForwardedCopy("/source_ffcc1906c85709f3851d8e6c",`${sfForwardedP0} 必须是 boolean`,{p0:sfForwardedP0}))(sfForwardedParameter(at)))
      return item
    } })(value, path)
    case 'decimal': return objectV1<Extract<TypedValueV1, { kind: 'decimal' }>>({ kind: enumV1(['decimal']), unit: nullableV1(keyV1), value: (item, at) => {
      const text = textV1(item, at)
      if (!/^-?(0|[1-9][0-9]*)(\.[0-9]*[1-9])?$/.test(text) || text === '-0') narrativeFail('decimal', new SfForwardedCopy("/source_751311450fbb34926d8293fe",'decimal 必须是规范十进制字符串'))
      return text
    } })(value, path)
    case 'text': return objectV1<Extract<TypedValueV1, { kind: 'text' }>>({ kind: enumV1(['text']), value: textV1 })(value, path)
    case 'enum': return objectV1<Extract<TypedValueV1, { kind: 'enum' }>>({ kind: enumV1(['enum']), value: keyV1 })(value, path)
    case 'entity-ref': return objectV1<Extract<TypedValueV1, { kind: 'entity-ref' }>>({ kind: enumV1(['entity-ref']), value: entityRef })(value, path)
    case 'ordered-set': {
      const set = objectV1<Extract<TypedValueV1, { kind: 'ordered-set' }>>({ kind: enumV1(['ordered-set']), values: arrayV1(typedValueDecoderV1) })(value, path)
      if (set.values.some(item => item.kind === 'ordered-set')) narrativeFail('value-depth', new SfForwardedCopy("/source_3f9505240da6614b66190d1b",'v1 ordered-set 仅包含原子值'))
      if (new Set(set.values.map(item => canonicalNarrativeJsonV1(item))).size !== set.values.length) narrativeFail('duplicate', new SfForwardedCopy("/source_af2eb40208a85a8e2a9087e0",'有序集合值重复'))
      return set
    }
    default: return narrativeFail('value-kind', ((sfForwardedP02) => new SfForwardedCopy("/source_3427f82ffad7763e22e37d70",`${sfForwardedP02} 未知 typed value`,{p0:sfForwardedP02}))(sfForwardedParameter(path)))
  }
}
const setOf = <T>(decoder: DecoderV1<T>, identity: (item: T) => string): DecoderV1<T[]> => (value, path) => {
  const values = arrayV1(decoder)(value, path)
  if (new Set(values.map(identity)).size !== values.length) narrativeFail('duplicate', ((sfForwardedP03) => new SfForwardedCopy("/source_39613cf9696ba579e1eccda5",`${sfForwardedP03} 包含重复项`,{p0:sfForwardedP03}))(sfForwardedParameter(path)))
  return values.sort((a, b) => compareUnicodeCodePointsV1(identity(a), identity(b)))
}
const refs = <K extends SemanticKindV1>(kinds: readonly K[]) => setOf(semanticRefDecoderV1(kinds), r => r.semanticId)
const payloadDecoders: { [K in SemanticKindV1]: DecoderV1<NarrativePayloadsV1[K]> } = {
  entity: objectV1({ entityType: enumV1(['character', 'location', 'codex-entry', 'world-group']), canonicalLabel: textV1,
    aliases: uniqueKeysV1, sourceIdentity: sourceIdentityDecoderV1 }),
  event: objectV1({ eventType: enumV1(['action', 'observation', 'communication']),
    participants: setOf(objectV1({ entityRef, role: keyV1 }), p => `${p.entityRef.semanticId}\0${p.role}`),
    locationRefs: refs(['entity']), propositionRefs: refs(['assertion']), effectRefs: refs(NARRATIVE_KINDS_V1),
    communication: nullableV1(objectV1({ senderRef: entityRef, recipientRefs: refs(['entity']), channel: keyV1 })), observerRef: nullableV1(entityRef) }),
  assertion: objectV1({ subjectRef: entityRef, predicateKey: keyV1, value: typedValueDecoderV1,
    polarity: enumV1(['positive', 'negative']), supersedesRefs: refs(['assertion']) }),
  relation: objectV1({ fromRef: entityRef, toRef: entityRef, relationType: keyV1, direction: enumV1(['directed', 'symmetric']),
    value: typedValueDecoderV1, causeEventRef: nullableV1(eventRef) }),
  rule: objectV1({ scopeRefs: refs(NARRATIVE_KINDS_V1), statement: textV1, strength: enumV1(['hard', 'advisory']),
    validatorRef: nullableV1(objectV1({ key: keyV1, version: keyV1 })), preconditionRefs: refs(['assertion']) }),
  'epistemic-event': objectV1({ holderRef: entityRef, propositionRef: assertionRef, assertedValue: typedValueDecoderV1,
    transition: enumV1(['acquire', 'revise', 'forget', 'deny-awareness']), attitude: enumV1(['know', 'believe', 'doubt', 'unaware']),
    sourceEventRef: nullableV1(eventRef), revisesRef: nullableV1(semanticRefDecoderV1(['epistemic-event'])) }),
  development: objectV1({ developmentType: enumV1(['thread', 'goal', 'conflict', 'commitment', 'foreshadow']),
    ownerRefs: refs(['entity']), memberRefs: refs(NARRATIVE_KINDS_V1),
    state: enumV1(['open', 'advancing', 'blocked', 'resolved', 'fulfilled', 'abandoned']),
    transitionEventRefs: refs(['event']), resolutionEvidenceIds: uniqueKeysV1 }),
  disclosure: objectV1({ subjectRefs: refs(NARRATIVE_KINDS_V1), audienceKeys: uniqueKeysV1,
    sequenceKey: keyV1, unitKey: keyV1, spanRef: keyV1 }),
}
const envelopeShape: { [K in keyof NarrativeEnvelopeV1]: DecoderV1<NarrativeEnvelopeV1[K]> } = {
  irVersion: enumV1([1]), semanticId: semanticIdDecoder, revisionHash: hashV1, kind: enumV1(NARRATIVE_KINDS_V1),
  scope: scopeDecoder, modality: enumV1(['established', 'belief', 'intent', 'hypothesis']),
  reviewState: enumV1(['accepted', 'candidate', 'conflict', 'stale', 'rejected', 'source-missing', 'historical']),
  authority: enumV1(['author-confirmed', 'author-declared', 'derived', 'model-proposed']),
  confidence: nullableV1((value, path) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) narrativeFail('confidence', ((sfForwardedP04) => new SfForwardedCopy("/source_8cde53e09fc1c93492b6053d",`${sfForwardedP04} 必须在 [0,1]`,{p0:sfForwardedP04}))(sfForwardedParameter(path)))
    return value
  }),
  time: narrativeTimeDecoderV1, perspectiveKeys: uniqueKeysV1, visibility: visibilityDecoder, evidenceIds: uniqueKeysV1,
  dependencies: setOf(objectV1({ semanticId: semanticIdDecoder, revisionHash: hashV1,
    role: enumV1(['supports', 'contradicts', 'derived-from', 'causes', 'requires']) }), d => `${d.semanticId}\0${d.role}`),
  provenance: objectV1({ sourceResourceKey: keyV1, sourceField: pointerV1, sourceRevision: keyV1,
    sourceContentHash: hashV1, adoptionReceiptRef: nullableV1(keyV1), manualDeclarationRef: nullableV1(keyV1) }),
  authorCreatedAt: uintV1, authorUpdatedAt: uintV1,
}
const recordDecoder: DecoderV1<NarrativeRecordV1> = (value, path) => {
  const kind = enumV1(NARRATIVE_KINDS_V1)((value as NarrativeRecordV1 | null)?.kind, `${path}.kind`)
  const record = objectV1({ ...envelopeShape, payload: payloadDecoders[kind] as DecoderV1<NarrativePayloadsV1[SemanticKindV1]> })(value, path) as NarrativeRecordV1
  const identity = parseNarrativeSemanticIdV1(record.semanticId)
  if (identity.kind !== kind || identity.ownerKey !== narrativeOwnerKeyV1(record.scope.owner)) narrativeFail('identity', new SfForwardedCopy("/source_55cb867c32c713cac021c5fa",'信封 owner/kind 与身份不一致'))
  const spec = narrativeResourceIdentitySpecV1(identity.source.resourceKind)
  if (record.provenance.sourceResourceKey !== `${spec.resourceIdentity!.contextKind}:${identity.source.sourceUid}`) {
    narrativeFail('provenance', new SfForwardedCopy("/source_4f1622c5cc6f3464285bef05",'身份与来源资源 key 不一致'))
  }
  if (record.authorUpdatedAt < record.authorCreatedAt) narrativeFail('audit-time', new SfForwardedCopy("/source_2aae4fb52c9ca33b76012a58",'审计修改时间早于创建'))
  if (record.visibility.class === 'restricted' ? record.visibility.audienceKeys.length === 0 : record.visibility.audienceKeys.length !== 0) {
    narrativeFail('visibility', new SfForwardedCopy("/source_d4f712932f03c1862d24b0bc",'restricted 必须声明受众，其他分类不能夹带受众授权'))
  }
  if (record.modality === 'intent' && record.visibility.class !== 'author-only') narrativeFail('intent-visibility', new SfForwardedCopy("/source_5113075c2fa1dd34ac6071cd",'v1 意图保持 author-only'))
  if (kind === 'entity' && record.kind === 'entity') {
    if (record.payload.entityType !== spec.resourceIdentity!.narrativeEntityType
      || canonicalNarrativeJsonV1(identity.source) !== canonicalNarrativeJsonV1(record.payload.sourceIdentity)) narrativeFail('entity-kind', new SfForwardedCopy("/source_aeb0191624177a9838f570b4",'实体类型/来源与注册表不一致'))
  }
  if (record.kind === 'event') {
    if ((record.payload.eventType === 'observation') !== (record.payload.observerRef !== null)
      || (record.payload.eventType === 'communication') !== (record.payload.communication !== null)
      || record.payload.communication?.recipientRefs.length === 0) narrativeFail('event-variant', new SfForwardedCopy("/source_1f3a79b1b724e4038b25484a",'观察/通信必须提供对应 typed payload'))
  }
  if (record.kind === 'rule' && record.payload.strength === 'hard' && !record.payload.validatorRef) narrativeFail('hard-rule', new SfForwardedCopy("/source_351152bbfd5a97b6daa50c9a",'hard rule 必須有版本化 validator'))
  if (record.kind === 'epistemic-event' && ((record.payload.transition === 'revise') !== (record.payload.revisesRef !== null)
    || (record.payload.transition === 'deny-awareness' && record.payload.attitude !== 'unaware'))) narrativeFail('epistemic-transition', new SfForwardedCopy("/source_46b0b0938e954a15089c71fd",'认知修订/不知声明结构不闭合'))
  record.time.disclosedAt = setOf(objectV1({ audienceKey: keyV1, sequenceKey: keyV1, unitKey: keyV1 }), canonicalNarrativeJsonV1)(record.time.disclosedAt, 'disclosedAt')
  return record
}
export const evidenceDecoderV1 = objectV1<EvidenceSpanV1>({ evidenceId: keyV1, sourceResourceKey: keyV1,
  fieldPointer: pointerV1, sourceRevision: keyV1, sourceContentHash: hashV1, normalizationVersion: enumV1(['raw-utf8-v1']),
  start: uintV1, end: uintV1, spanHash: hashV1, supportRole: enumV1(['supports', 'contradicts', 'context']) })
const aliasDecoder: DecoderV1<NarrativeIdentityAliasV1> = objectV1<NarrativeIdentityAliasV1>({ version: enumV1([1]), from: (value, path) => {
  if ((value as { kind?: string } | null)?.kind === 'semantic') return objectV1<Extract<NarrativeIdentityAliasV1['from'], { kind: 'semantic' }>>({ kind: enumV1(['semantic']), semanticId: semanticIdDecoder, revisionHash: hashV1 })(value, path)
  return objectV1<Extract<NarrativeIdentityAliasV1['from'], { kind: 'legacy-release' }>>({ kind: enumV1(['legacy-release']), worldCode: keyV1, releaseHash: hashV1, resourceKey: keyV1 })(value, path)
}, toSemanticId: semanticIdDecoder, reason: enumV1(['merge', 'derivation', 'legacy']), confirmationRef: keyV1 })

function parsedInput(input: unknown): unknown {
  let value = input
  if (typeof input === 'string') {
    try { value = JSON.parse(input) } catch { narrativeFail('json', new SfForwardedCopy("/source_e69d6032f72bf877d8ca8f95",'不是合法 JSON')) }
  }
  assertNarrativeJsonV1(value)
  return value
}
export function parseNarrativeRecordV1(input: unknown): NarrativeRecordV1 {
  return recordDecoder(parsedInput(input), 'record')
}
export function parseNarrativeIdentityAliasV1(input: unknown): NarrativeIdentityAliasV1 {
  return aliasDecoder(parsedInput(input), 'alias')
}
export function parseNarrativeIRBundleV1(input: unknown): NarrativeIRBundleV1 {
  const bundle = objectV1<NarrativeIRBundleV1>({ schema: enumV1(['storyforge.narrative-ir']), irVersion: enumV1([1]),
    scope: scopeDecoder, records: setOf(recordDecoder, r => r.semanticId), evidence: setOf(evidenceDecoderV1, e => e.evidenceId),
    timeContext: value => parseNarrativeTimeContextV1(value), aliases: setOf(aliasDecoder, a => canonicalNarrativeJsonV1(a.from)),
    semanticRootHash: hashV1 })(parsedInput(input), 'bundle')
  const context = bundle.timeContext
  context.timelines.sort((a, b) => compareUnicodeCodePointsV1(a.timelineKey, b.timelineKey))
  context.sequences.sort((a, b) => compareUnicodeCodePointsV1(a.sequenceKey, b.sequenceKey))
  context.anchors.sort((a, b) => compareUnicodeCodePointsV1(a.eventKey, b.eventKey))
  context.before.sort((a, b) => compareUnicodeCodePointsV1(canonicalNarrativeJsonV1(a), canonicalNarrativeJsonV1(b)))
  context.mappings.sort((a, b) => compareUnicodeCodePointsV1(a.mappingKey, b.mappingKey))
  const bundleScopeKey = canonicalNarrativeJsonV1(bundle.scope)
  for (const record of bundle.records) {
    if (canonicalNarrativeJsonV1(record.scope) !== bundleScopeKey) narrativeFail('scope', new SfForwardedCopy("/source_847abcf0e0d763b59f1de492",'同一 IR bundle 不允许混装 owner/branch/revision'))
  }
  return bundle
}
export function encodeNarrativeIRBundleV1(input: NarrativeIRBundleV1): string {
  return canonicalNarrativeJsonV1(parseNarrativeIRBundleV1(input))
}

/** Walk only an already exact-decoded record. Ref-shaped leaves cannot be
 * supplied as arbitrary JSON payloads. Includes every nested TypedValue. */
function isReferenceLeaf(value: Record<string, unknown>): boolean {
  return Object.keys(value).length === 3 && typeof value.semanticId === 'string'
    && typeof value.revisionHash === 'string' && typeof value.kind === 'string'
}

/** The same validated leaves as mapNarrativeReferencesV1, without allocating
 * an unused copy of every non-reference object during read-only traversal. */
export function forEachNarrativeReferenceV1(record: NarrativeRecordV1, visit: (ref: SemanticRefV1) => void): void {
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) { for (const child of value) walk(child); return }
    if (!value || typeof value !== 'object') return
    const obj = value as Record<string, unknown>
    if (isReferenceLeaf(obj)) { visit(ref(obj, 'ref')); return }
    for (const key of Object.keys(obj)) walk(obj[key])
  }
  walk(record)
}

export function mapNarrativeReferencesV1(record: NarrativeRecordV1, map: (ref: SemanticRefV1) => SemanticRefV1): NarrativeRecordV1 {
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk)
    if (!value || typeof value !== 'object') return value
    const obj = value as Record<string, unknown>
    if (isReferenceLeaf(obj)) return map(ref(obj, 'ref'))
    return Object.fromEntries(Object.entries(obj).map(([key, item]) => [key, walk(item)]))
  }
  return walk(record) as NarrativeRecordV1
}
