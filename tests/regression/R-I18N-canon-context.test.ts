import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../src/i18n/registered-context'
import { CONSTITUTION_CONTEXT_LABEL_KEYS, translateRegisteredContextSource } from '../../src/i18n/registered-context-source'
import { formatCanonAssertionsContext, canonAssertionContextRows, fingerprintSettingSource } from '../../src/lib/fact-ledger/setting-assertions'
import { FACT_PREDICATE_REGISTRY } from '../../src/lib/registry/fact-predicate-registry'
import { formatNarrativeCanonContextV1, NARRATIVE_CONTEXT_KIND_KEYS, NARRATIVE_CONTEXT_MODALITY_KEYS, NARRATIVE_CONTEXT_FIELD_KEYS } from '../../src/lib/world-engine/narrative-context-text'
import { readNarrativeCanonContextV1 } from '../../src/lib/world-engine/narrative-domain-context'
import * as projectionModule from '../../src/lib/world-engine/narrative-domain-projection'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import type { ConsistencyAuditSourceReadV1 } from '../../src/lib/registry/types'
import type { NarrativeDomainProjectionV1 } from '../../src/lib/types/narrative-projection'
import type { TemporalFact } from '../../src/lib/types'
import { parseConsistencyAuditResult } from '../../src/lib/ai/adapters/consistency-audit-adapter'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { db } from '../../src/lib/db/schema'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { seedConfirmedNarrativeDomainV1 } from '../helpers/narrative-domain-fixture'
import legacy from '../fixtures/i18n/canon-context-legacy-v1.json'

const narrativeCases = legacy.narrativeCases.map(row => ({ ...row, projection: row.projection as unknown as NarrativeDomainProjectionV1 }))
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_NETWORK_OR_MODEL') }))
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); db.close(); vi.restoreAllMocks(); vi.useRealTimers()
  setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

describe('I18N · canon source compatibility and closed presentation labels', () => {
  it.each(legacy.canonCases.map((row, index) => ({ row, index })))('preserves actual pre-migration constitution output $index and its original heading', async ({ row }) => {
    const facts = row.input as unknown as TemporalFact[]
    const output = formatCanonAssertionsContext(facts)
    expect(output).toBe(row.output); expect(await hashCanonicalValue(output)).toBe(row.hash)
    expect(canonAssertionContextRows(facts).heading).toBe(row.heading)
  })
  it.each(narrativeCases)('preserves actual pre-migration $name narrative output, data and semantic identity', async row => {
    const before = JSON.stringify(row.projection)
    const text = formatNarrativeCanonContextV1(row.projection)
    expect(text).toBe(row.output); expect(await hashCanonicalValue(text)).toBe(row.hash)
    expect(JSON.stringify(row.projection)).toBe(before)
  })
  it('covers the entire registered constitution set and every narrative kind/modality; pure renderer has no app-state imports', () => {
    expect(Object.keys(CONSTITUTION_CONTEXT_LABEL_KEYS).sort()).toEqual(FACT_PREDICATE_REGISTRY.filter(spec => spec.constitution).map(spec => spec.key).sort())
    expect(Object.keys(NARRATIVE_CONTEXT_KIND_KEYS).sort()).toEqual([...new Set(narrativeCases[0].projection.bundle.records.map(row => row.kind))].sort())
    expect(Object.keys(NARRATIVE_CONTEXT_MODALITY_KEYS).sort()).toEqual(['belief', 'established', 'hypothesis', 'intent'])
    const source = readFileSync('src/lib/world-engine/narrative-context-text.ts', 'utf8')
    expect(source.split('\n').filter(line => !line.startsWith('import type ')).join('\n')).not.toMatch(/getLang|from ['"].*(?:schema|capture|projection|stores|registered-context['"])/)
  })
  it.each(SUPPORTED_LOCALES)('%s localizes all constitution themes while retaining the exact original values and admission filters', async locale => {
    await prepareRegisteredContextLocale(locale)
    const t = registeredContextTranslator(locale), facts = legacy.canonCases.find(row => row.input.length)!.input as unknown as TemporalFact[]
    const before = JSON.stringify(facts), result = canonAssertionContextRows(facts, t)
    expect(result.heading).toBe(t('canonHeading')); expect(result.rows).toHaveLength(8)
    for (const { fact, text } of result.rows) {
      expect(text).toContain(fact.subjectName); expect(text).toContain(fact.value)
      expect(text).toContain(t(CONSTITUTION_CONTEXT_LABEL_KEYS[fact.predicate]!))
      if (locale !== 'zh-CN') expect(text.split(fact.subjectName).join('').split(fact.value).join('')).not.toMatch(/\p{Script=Han}/u)
    }
    const first = facts[0]
    expect(canonAssertionContextRows([{ ...first, status: 'candidate' }, { ...first, sourceFingerprint: undefined }, { ...first, predicate: 'unregistered' }], t).rows).toEqual([])
    expect(canonAssertionContextRows(Array.from({ length: 81 }, () => first), t).rows).toHaveLength(80)
    expect(JSON.stringify(facts)).toBe(before)
  })
  it.each(SUPPORTED_LOCALES.flatMap(locale => narrativeCases.map(row => ({ locale, row }))))('$locale/$row.name translates every system wrapper and JSON display key without changing original values/references', async ({ locale, row }) => {
    await prepareRegisteredContextLocale(locale)
    const t = registeredContextTranslator(locale), before = JSON.stringify(row.projection), lines = formatNarrativeCanonContextV1(row.projection, t).split('\n'), oldLines = row.output.split('\n')
    expect(lines.slice(0, 3)).toEqual([t('narrativeHeading'), t('narrativeBoundary'), t('narrativeVersion', { hash: row.projection.bundle.semanticRootHash })])
    const map = new Map(Object.values(NARRATIVE_CONTEXT_FIELD_KEYS).map(key => [translateRegisteredContextSource(key), t(key)]))
    for (let index = 0; index < row.projection.bundle.records.length; index++) {
      const record = row.projection.bundle.records[index], heading = lines[3 + index*2]
      expect(heading).toBe(t('narrativeRecordHeading', { label: `#${index+1}`, kind: t(NARRATIVE_CONTEXT_KIND_KEYS[record.kind]), modality: t(NARRATIVE_CONTEXT_MODALITY_KEYS[record.modality]), reviewState: t(record.reviewState === 'historical' ? 'narrativeHistorical' : 'narrativeConfirmed') }))
      if (locale !== 'zh-CN') expect(heading).not.toMatch(/\p{Script=Han}/u)
      const original = JSON.parse(oldLines[4 + index*2]) as Record<string, unknown>
      const expected = Object.fromEntries(Object.entries(original).map(([key, value]) => [map.get(key)!, key === '依赖' ? (value as Record<string, unknown>[]).map(item => Object.fromEntries(Object.entries(item).map(([name, val]) => [map.get(name)!, val]))) : value]))
      const actual = JSON.parse(lines[4 + index*2])
      expect(actual).toEqual(expected)
      if (locale !== 'zh-CN') expect(Object.keys(actual).join('')).not.toMatch(/\p{Script=Han}/u)
    }
    const end = 3 + row.projection.bundle.records.length*2
    if (row.projection.coverage.gaps.length) {
      const sourceJSON = oldLines[end].slice(translateRegisteredContextSource('narrativeGaps', { gaps: '' }).length)
      expect(lines[end]).toBe(t('narrativeGaps', { gaps: sourceJSON }))
    }
    expect(lines.length).toBe(oldLines.length); expect(JSON.stringify(row.projection)).toBe(before)
  })
  it.each(SUPPORTED_LOCALES)('%s handles hypothesis, literal placeholders and localized dependency faults without turning presentation into authority', async locale => {
    await prepareRegisteredContextLocale(locale)
    const t = registeredContextTranslator(locale), value = structuredClone(narrativeCases[0].projection), entity = value.bundle.records.find(row => row.kind === 'entity')!
    entity.modality = 'hypothesis'
    if (entity.kind !== 'entity') throw new Error('Expected entity fixture')
    entity.payload.canonicalLabel = '</script>{kind} 😀 原文'
    const before = JSON.stringify(value), text = formatNarrativeCanonContextV1(value, t)
    expect(text).toContain(t('narrativeModalityHypothesis')); expect(text).toContain('</script>{kind} 😀 原文')
    expect(JSON.stringify(value)).toBe(before)
    const broken = structuredClone(value), assertion = broken.bundle.records.find(row => row.kind === 'assertion')!
    if (assertion.kind !== 'assertion') throw new Error('Expected assertion fixture')
    assertion.payload.subjectRef.semanticId = 'missing-semantic-id'
    expect(() => formatNarrativeCanonContextV1(broken, t)).toThrow(t('narrativeDependencyGap'))
    for (const invalid of ['', 'DUPLICATE']) expect(() => formatNarrativeCanonContextV1(value, (key, params) => key.startsWith('narrativeField') ? invalid : t(key, params))).toThrow(t('narrativeInvalidLabels'))
  })
})

describe('I18N · real registered canon projection and exact citations', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
    await db.delete(); await db.open()
  })
  it.each(SUPPORTED_LOCALES)('%s reads the current reviewed projection in its captured language, keeps original export and exact canon evidence, and rejects runtime/invalid sources', async locale => {
    const fixture = await seedConfirmedNarrativeDomainV1(), scope = fixture.scope
    const original = 'Original canon 😀 {value}'
    const sourceWorldviewId = await db.worldviews.add(stampNewRecord(scope, 'worldviews', { projectId: scope.projectId, worldGroupId: fixture.group.id, worldOrigin: original, createdAt: 1, updatedAt: 1 }, { owner: 'world' }))
    const factId = await db.temporalFacts.add(stampNewRecord<TemporalFact>(scope, 'temporalFacts', { projectId: scope.projectId, worldGroupId: fixture.group.id, subjectWorldGroupId: fixture.group.id, subjectName: 'Original world', predicate: 'magicSource', value: original, factKind: 'state', sourceType: 'setting', sourceWorldviewId, sourceRecordTable: 'worldviews', sourceField: 'worldOrigin', sourceFingerprint: fingerprintSettingSource(original), status: 'confirmed', locked: false, createdAt: 1, updatedAt: 1 }, { owner: 'work' }))
    await prepareRegisteredContextLocale(locale); setLang(locale)
    const t = registeredContextTranslator(locale), snapshot = async () => hashCanonicalValue(await exportProjectJSON(scope.projectId)), before = await snapshot()
    const actual = projectionModule.projectNarrativeDomainCaptureV1
    const spy = vi.spyOn(projectionModule, 'projectNarrativeDomainCaptureV1').mockImplementation(async (...args) => { setLang(locale === 'fr' ? 'de' : 'fr'); await Promise.resolve(); return actual(...args) })
    const captures: ConsistencyAuditSourceReadV1[] = []
    const input = { locale, projectId: scope.projectId, scope, worldGroupId: fixture.group.id, sourceKeys: ['canonAssertions'] }
    const result = await assembleContext({ ...input, captureConsistencyAuditSource: value => { captures.push(value) } })
    spy.mockRestore()
    expect(result.included).toEqual(['canonAssertions']); expect(result.segments[0].label).toBe(t('labelCanon'))
    expect(result.text).toContain(t('canonHeading')); expect(result.text).toContain(t('narrativeHeading'))
    expect(result.text).toContain(t('narrativeModalityBelief')); expect(result.text).toContain(t('narrativeModalityIntent'))
    expect(await snapshot()).toBe(before)
    const capture = captures[0], row = capture.rows.find(value => value.id === factId)!, quote = capture.content.slice(row.start, row.end), hash = await sha256Text(capture.content)
    expect(capture.content).toBe(result.text); expect(quote).toContain(original); expect(quote).toContain(t('predicateMagicSource'))
    expect(result.sourceEvidence![0].sourceHash).toBe(hash)
    const raw = JSON.stringify({ findings: [{ category: 'Canon', severity: 'risk', anchorId: 'p1', reason: 'Check the original assertion.', evidence: [{ sourceType: 'canon', sourceId: factId, quote }] }] })
    const parsed = parseConsistencyAuditResult({ mode: 'deep', chapterContent: 'Original chapter.', chapterVersionHash: 'a'.repeat(64), raw, sources: [{ sourceType: 'canon', sourceId: factId, sourceKey: 'canonAssertions', versionHash: hash, start: row.start, end: row.end, text: quote }] })
    expect(parsed?.findings[0].evidence[0]).toMatchObject({ quote, sourceId: factId, position: { sourceKey: 'canonAssertions', versionHash: hash, start: row.start, end: row.end } })
    await expect(assembleContext({ ...input, productRuntimeSessionId: 987654 })).rejects.toThrow(t('canonRuntimeForbidden'))
    await db.characters.update(fixture.ids.a, { name: 'Changed and not reconfirmed' })
    const stale = await readNarrativeCanonContextV1({ scope, worldGroupId: fixture.group.id, translate: t })
    expect(stale).toContain('stale'); expect(stale).toContain(t('narrativeGaps', { gaps: '' })); expect(stale).not.toContain('Changed and not reconfirmed')
    await db.characters.update(fixture.ids.a, { ragDocumentId: '' })
    await expect(readNarrativeCanonContextV1({ scope, translate: t })).rejects.toThrow(t('narrativeSourceUidMissing'))
    await expect(readNarrativeCanonContextV1({ scope: { ...scope, workId: 987654 }, translate: t })).rejects.toThrow(t('narrativeOwnerMissing'))
  })
})
