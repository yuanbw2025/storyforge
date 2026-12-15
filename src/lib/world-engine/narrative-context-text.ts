import { translateRegisteredContextSource, type RegisteredContextKey, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import type { NarrativeRecordV1 } from '../types/narrative-ir'
import type { NarrativeDomainProjectionV1 } from '../types/narrative-projection'
import { canonicalNarrativeJsonV1, compareUnicodeCodePointsV1, narrativeFail } from './narrative-json'

export const NARRATIVE_CONTEXT_KIND_KEYS: Record<NarrativeRecordV1['kind'], RegisteredContextKey> = {
  entity: 'narrativeKindEntity', event: 'narrativeKindEvent', assertion: 'narrativeKindAssertion',
  relation: 'narrativeKindRelation', rule: 'narrativeKindRule', 'epistemic-event': 'narrativeKindKnowledge',
  development: 'narrativeKindDevelopment', disclosure: 'narrativeKindDisclosure',
}
export const NARRATIVE_CONTEXT_MODALITY_KEYS: Record<NarrativeRecordV1['modality'], RegisteredContextKey> = {
  established: 'narrativeModalityEstablished', belief: 'narrativeModalityBelief',
  intent: 'narrativeModalityIntent', hypothesis: 'narrativeModalityHypothesis',
}
export const NARRATIVE_CONTEXT_FIELD_KEYS = {
  prose: 'narrativeFieldProse', content: 'narrativeFieldContent', time: 'narrativeFieldTime',
  visibility: 'narrativeFieldVisibility', audience: 'narrativeFieldAudience', dependencies: 'narrativeFieldDependencies',
  reference: 'narrativeFieldReference', relation: 'narrativeFieldRelation',
} as const satisfies Record<string, RegisteredContextKey>

/** Passive presentation of an already verified projection. No source selection,
 * persistence or authority is created here; semantic IDs/root stay untouched. */
export function formatNarrativeCanonContextV1(
  projection: NarrativeDomainProjectionV1,
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): string {
  const fields = Object.fromEntries(Object.entries(NARRATIVE_CONTEXT_FIELD_KEYS).map(([key, value]) => [key, t(value)])) as Record<keyof typeof NARRATIVE_CONTEXT_FIELD_KEYS, string>
  const names = Object.values(fields)
  if (names.some(name => !name.trim()) || new Set(names).size !== names.length) {
    narrativeFail('context-labels', t('narrativeInvalidLabels'))
  }
  const records = projection.bundle.records
  const labels = new Map(records.map((record, index) => [record.semanticId, `#${index + 1}`]))
  function readableReferences(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(readableReferences)
    if (!value || typeof value !== 'object') return value
    const object = value as Record<string, unknown>
    if (typeof object.semanticId === 'string' && typeof object.revisionHash === 'string') {
      return labels.get(object.semanticId) ?? narrativeFail('dependency-gap', t('narrativeDependencyGap'))
    }
    return Object.fromEntries(Object.entries(object).map(([key, item]) => [key, readableReferences(item)]))
  }
  function describe(record: NarrativeRecordV1): string {
    const time = Object.fromEntries(Object.entries(record.time).filter(([, value]) => value !== null && (!Array.isArray(value) || value.length)))
    const prose = ['event', 'development'].includes(record.kind)
      ? projection.sources.find(source => source.sourceResourceKey === record.provenance.sourceResourceKey
        && source.sourceRevision === record.provenance.sourceRevision && source.fieldPointer === record.provenance.sourceField)?.text
      : undefined
    const heading = t('narrativeRecordHeading', {
      label: labels.get(record.semanticId)!, kind: t(NARRATIVE_CONTEXT_KIND_KEYS[record.kind]),
      modality: t(NARRATIVE_CONTEXT_MODALITY_KEYS[record.modality]),
      reviewState: t(record.reviewState === 'historical' ? 'narrativeHistorical' : 'narrativeConfirmed'),
    })
    return `${heading}\n${canonicalNarrativeJsonV1({
      ...(prose ? { [fields.prose]: prose } : {}), [fields.content]: readableReferences(record.payload),
      ...(Object.keys(time).length ? { [fields.time]: time } : {}),
      [fields.visibility]: record.visibility.class, [fields.audience]: record.visibility.audienceKeys,
      ...(record.dependencies.length ? { [fields.dependencies]: record.dependencies.map(item => ({ [fields.reference]: labels.get(item.semanticId), [fields.relation]: item.role })) } : {}),
    })}`
  }
  const gaps = projection.coverage.gaps.map(gap => ({ sourceKey: gap.sourceKey, code: gap.code }))
    .sort((a, b) => compareUnicodeCodePointsV1(canonicalNarrativeJsonV1(a), canonicalNarrativeJsonV1(b)))
  return [
    t('narrativeHeading'), t('narrativeBoundary'), t('narrativeVersion', { hash: projection.bundle.semanticRootHash }),
    ...records.map(describe),
    ...(gaps.length ? [t('narrativeGaps', { gaps: canonicalNarrativeJsonV1(gaps) })] : []),
  ].join('\n')
}
