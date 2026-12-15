import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { db } from '../../src/lib/db/schema'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../src/i18n/registered-context'
import { formatCurrentFactsContext } from '../../src/lib/fact-ledger/facts-context-text'
import { FACT_CONTEXT_LABEL_KEYS } from '../../src/i18n/registered-context-source'
import { FACT_PREDICATE_REGISTRY } from '../../src/lib/registry/fact-predicate-registry'
import { CONTEXT_SOURCE_BY_KEY } from '../../src/lib/registry/context-sources'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { buildLongTermConsistencyDossierV1, formatLongTermConsistencyDossierV1 } from '../../src/lib/memory/consistency-dossier'
import type { DossierPresentationV1 } from '../../src/lib/memory/consistency-dossier-text'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { runDurableConsistencyAuditV1 } from '../../src/lib/agent/run/consistency-audit-durable'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { seedFactsDossierFixture } from '../fixtures/i18n/facts-dossier-fixture'
import legacy from '../fixtures/i18n/facts-dossier-deterministic-legacy-v1.json'
import originalOpaque from '../fixtures/i18n/facts-dossier-legacy-v1.json'
import type { LongTermConsistencyDossierV1 } from '../../src/lib/types/memory-engineering'

prepareLanguageSwitches(['de', 'fr'])

const KEYS = ['currentFacts', 'characterFacts', 'consistencyDossier']
const MODES = ['full', 'capped', 'empty'] as const
function currentCase(mode: string): typeof legacy.cases[number] {
  return mode === 'capped'
    ? JSON.parse(readFileSync('tests/fixtures/i18n/facts-dossier-service-capacity-20261203-v1.json', 'utf8'))
    : legacy.cases.find(row => row.mode === mode)!
}
function options(f: Awaited<ReturnType<typeof seedFactsDossierFixture>>) { return { scope: f.scope, boundaryChapterId: f.current.chapterId, query: 'Original', maxTokens: f.mode === 'capped' ? 256 : 6000, authorizeGenerativeReview: true } }
function request(f: Awaited<ReturnType<typeof seedFactsDossierFixture>>, locale: typeof SUPPORTED_LOCALES[number]) { return { locale, projectId: f.scope.projectId, scope: f.scope, chapterId: f.current.chapterId, outlineNodeId: f.current.outlineNodeId, worldGroupId: null, subjectCharacterName: 'Alice' } }
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_NETWORK_OR_MODEL') }))
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
  await db.delete(); await db.open()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); vi.useRealTimers(); vi.restoreAllMocks(); window.history.replaceState(null, '', '/'); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('I18N · facts and canonical dossier display', () => {
  it.each(legacy.cases)('retains historical $mode formatting and verifies the current complete-read dossier', async row => {
    const f = await seedFactsDossierFixture(row.mode as typeof MODES[number])
    for (const segment of row.segments) {
      const source = CONTEXT_SOURCE_BY_KEY.get(segment.key)!, text = await source.read(request(f, 'zh-CN'))
      expect(source.label).toBe(segment.label); expect(text).toBe(segment.content); expect(await sha256Text(text)).toBe(segment.hash)
    }
    expect(formatLongTermConsistencyDossierV1(row.dossier as unknown as LongTermConsistencyDossierV1)).toBe(row.text)
    const dossier = await buildLongTermConsistencyDossierV1(options(f))
    const text = formatLongTermConsistencyDossierV1(dossier), textHash = await sha256Text(text)
    if (row.mode === 'capped') {
      expect(dossier.tokenBudget.truncated).toBe(false)
      expect(dossier.currentStates).toHaveLength(5); expect(dossier.keywordEvidence).toHaveLength(12); expect(dossier.timeline).toHaveLength(2)
      if (process.env.I18N_DOSSIER_REPORT) {
        writeFileSync(process.env.I18N_DOSSIER_REPORT, JSON.stringify({ ...row, dossier, text, textHash }, null, 2) + '\n')
        return
      }
    }
    const expected = currentCase(row.mode)
    expect(dossier).toEqual(expected.dossier); expect(text).toBe(expected.text)
    expect(textHash).toBe(expected.textHash)
  })
  it.each(originalOpaque.cases)('keeps the earlier random-identity $mode canonical snapshot unmodified and byte readable', async row => {
    const d = row.dossier as unknown as LongTermConsistencyDossierV1, before = JSON.stringify(d)
    expect(formatLongTermConsistencyDossierV1(d)).toBe(row.text)
    expect(await sha256Text(formatLongTermConsistencyDossierV1(d))).toBe(row.textHash)
    expect(JSON.stringify(d)).toBe(before)
  })
  it('covers every predicate without changing its keys, aliases, enums or admission registry', () => {
    expect(Object.keys(FACT_CONTEXT_LABEL_KEYS).sort()).toEqual(FACT_PREDICATE_REGISTRY.map(row => row.key).sort())
  })
  it.each(SUPPORTED_LOCALES.flatMap(locale => MODES.map(mode => ({ locale, mode }))))('$locale/$mode renders native sections from the exact selected snapshot without changing canonical data, policy, budget or export', async ({ locale, mode }) => {
    const f = await seedFactsDossierFixture(mode); await prepareRegisteredContextLocale(locale)
    const t = registeredContextTranslator(locale), before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId)), calls: unknown[] = [], baselineCalls: unknown[] = []
    const baseline = await buildLongTermConsistencyDossierV1({ ...options(f), inspectSourcePolicy: p => { baselineCalls.push(p); return true } })
    let captured: DossierPresentationV1 | undefined
    const dossier = await buildLongTermConsistencyDossierV1({ ...options(f), translate: t, capturePresentation: p => { captured = p }, inspectSourcePolicy: p => { calls.push(p); return true } })
    expect(dossier).toEqual(baseline); expect(calls).toEqual(baselineCalls)
    expect(dossier.dossierHash).toBe(currentCase(mode).dossier.dossierHash)
    expect(captured).toBeDefined(); const p = captured!, snapshot = JSON.stringify(p), text = formatLongTermConsistencyDossierV1(dossier, { locale, translate: t, presentation: p })
    expect(text).toContain(t('dossierHeading', { chapterId: String(f.current.chapterId), hash: dossier.dossierHash }))
    expect(text).toContain(t('dossierModelAuthorized')); expect(dossier.tokenBudget.modelCalls).toBe(0)
    expect(JSON.stringify(p)).toBe(snapshot); expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
    if (mode === 'full') {
      for (const value of ['Alice', 'Original {belief} 😀', 'original-key-1', 'original-field', 'Original {value} 😀', 'Original event 1', 'Original evidence 0']) expect(text).toContain(value)
      expect(text).toContain(t('dossierOrdinal', { order: '1' })); expect(text).toContain(t('dossierConflict', { subject: 'Alice', predicate: 'location' }))
      expect(text).toContain(t('dossierSourceReview', { exportId: dossier.sourceRefs.find(row => row.status === 'stale')!.exportId }))
    }
    if (mode === 'capped') { expect(dossier.tokenBudget.truncated).toBe(false); expect(text).not.toContain(t('dossierTruncated')); expect(p.keywordEvidence).toHaveLength(12) }
    if (locale === 'zh-CN') expect(text).toBe(currentCase(mode).text)
  })
  it.each(SUPPORTED_LOCALES)('%s reaches all three registered readers/assembly with captured language, exact original values and full source hashes', async locale => {
    const f = await seedFactsDossierFixture(), before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))
    const pending = assembleContext({ ...request(f, locale), sourceKeys: KEYS }); setLang(locale === 'fr' ? 'de' : 'fr')
    const result = await pending, t = registeredContextTranslator(locale)
    expect(result.included).toEqual(KEYS)
    for (const [index, segment] of result.segments.entries()) { expect(result.sourceEvidence!.find(row => row.key === result.included[index])!.sourceHash).toBe(await sha256Text(segment.content)); if (locale !== 'zh-CN') expect(segment.content+segment.label).not.toMatch(/\p{Script=Han}/u) }
    for (const spec of FACT_PREDICATE_REGISTRY) expect(result.segments[0].content).toContain(t(FACT_CONTEXT_LABEL_KEYS[spec.key]!))
    expect(result.segments[0].content).not.toContain('EXCLUDED_UNKNOWN_RANGE'); expect(result.segments[0].content).not.toContain('EXCLUDED_CANDIDATE'); expect(result.segments[0].content).not.toContain('EXCLUDED_OTHER_WORLD')
    // Character enrichment intentionally reads confirmed whole-book facts, not a chapter-time projection.
    expect(result.segments[1].content).toContain('EXCLUDED_UNKNOWN_RANGE'); expect(result.segments[1].content).not.toContain('EXCLUDED_OTHER_WORLD')
    expect(result.text).toContain('opaque-predicate'); expect(result.text).toContain('Original opaque value')
    expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
  })
  it.each(SUPPORTED_LOCALES)('%s keeps source caps/empty inputs and preserves authored Han rather than scanning translated output', async locale => {
    const f = await seedFactsDossierFixture(); await prepareRegisteredContextLocale(locale)
    for (let i = 1; i <= 90; i++) await f.fact(`Original CAP_${i}`)
    const input = request(f, locale), current = await CONTEXT_SOURCE_BY_KEY.get('currentFacts')!.read(input), character = await CONTEXT_SOURCE_BY_KEY.get('characterFacts')!.read(input)
    expect(current.split('\n').length-1).toBe(80); expect(character.split('\n').length-1).toBe(60)
    expect(current).toContain('Original CAP_1'); expect(current).not.toContain('Original CAP_90'); expect(character).not.toContain('Original CAP_90')
    expect(await CONTEXT_SOURCE_BY_KEY.get('currentFacts')!.read({ ...input, chapterId: null })).toBe('')
    expect(await CONTEXT_SOURCE_BY_KEY.get('characterFacts')!.read({ ...input, subjectCharacterName: ' ' })).toBe('')
    await db.temporalFacts.update(f.factIds[0], { subjectName: '原始作者 {subject}', value: '原文 {value} <tag> 😀' })
    const raw = await CONTEXT_SOURCE_BY_KEY.get('currentFacts')!.read(input)
    expect(raw).toContain('原始作者 {subject}'); expect(raw).toContain('原文 {value} <tag> 😀')
  })
  it.each(SUPPORTED_LOCALES)('%s renders with DB closed, rejects mismatched material, and never guesses old opaque findings', async locale => {
    const f = await seedFactsDossierFixture(); await prepareRegisteredContextLocale(locale)
    let captured: DossierPresentationV1 | undefined
    const dossier = await buildLongTermConsistencyDossierV1({ ...options(f), capturePresentation: p => { captured = p } }), p = captured!, t = registeredContextTranslator(locale), before = JSON.stringify({ dossier, p })
    db.close(); expect(formatLongTermConsistencyDossierV1(dossier, { locale, translate: t, presentation: p })).toContain('Original {belief} 😀')
    const mismatch = structuredClone(p); mismatch.origin.workCode += '-wrong'
    expect(() => formatLongTermConsistencyDossierV1(dossier, { locale, translate: t, presentation: mismatch })).toThrow(t('dossierPresentationMismatch'))
    const wrongHash = { ...p, dossierHash: '0'.repeat(64) }
    expect(() => formatLongTermConsistencyDossierV1(dossier, { locale, translate: t, presentation: wrongHash })).toThrow(t('dossierPresentationMismatch'))
    expect(() => formatLongTermConsistencyDossierV1(dossier, { locale, translate: t, presentation: { ...p, version: 99 } as never })).toThrow(t('dossierPresentationInvalid'))
    if (locale !== 'zh-CN') expect(() => formatLongTermConsistencyDossierV1(dossier, { locale, translate: t })).toThrow(t('dossierPresentationMissing'))
    else expect(formatLongTermConsistencyDossierV1(dossier)).toBe(legacy.cases[0].text)
    expect(JSON.stringify({ dossier, p })).toBe(before)
  })
  it.each(SUPPORTED_LOCALES)('%s requires an explicit language when a translator is supplied, including untyped callers', async locale => {
    const f = await seedFactsDossierFixture(); await prepareRegisteredContextLocale(locale)
    const t = registeredContextTranslator(locale), dossier = await buildLongTermConsistencyDossierV1(options(f))
    expect(() => formatLongTermConsistencyDossierV1(dossier, { translate: t } as never)).toThrow(t('dossierPresentationInvalid'))
  })
  it.each(SUPPORTED_LOCALES)('%s keeps optional policy exclusions and localized boundary/identity/sequence errors without creating a Run', async locale => {
    const f = await seedFactsDossierFixture(); await prepareRegisteredContextLocale(locale); const t = registeredContextTranslator(locale)
    let captured: DossierPresentationV1 | undefined
    const d = await buildLongTermConsistencyDossierV1({ ...options(f), translate: t, capturePresentation: p => { captured = p }, inspectSourcePolicy: source => source.required })
    expect(d.keywordEvidence).toEqual([]); expect(captured!.keywordEvidence).toEqual([]); expect(d.structuredFacts.length).toBeGreaterThan(0)
    await expect(buildLongTermConsistencyDossierV1({ ...options(f), boundaryChapterId: 999999, translate: t })).rejects.toThrow(t('dossierBoundaryMissing'))
    await db.worlds.update(f.scope.worldId, { code: '' })
    await expect(buildLongTermConsistencyDossierV1({ ...options(f), translate: t })).rejects.toThrow(t('dossierIdentityMissing'))
    await db.worlds.update(f.scope.worldId, { code: 'S-I18N28-FIX001' })
    await db.outlineNodes.update(f.current.outlineNodeId, { type: 'volume' })
    await expect(buildLongTermConsistencyDossierV1({ ...options(f), translate: t })).rejects.toThrow(t('dossierChapterMissing'))
    expect(await db.agentRuns.count()).toBe(0)
  })
  it.each(SUPPORTED_LOCALES)('%s supplies the real readonly durable audit with native current-fact/dossier blocks and unchanged Canon', async locale => {
    const f = await seedFactsDossierFixture(), before = await buildLongTermConsistencyDossierV1(options(f)), content = (await db.chapters.get(f.current.chapterId))!.content
    let calls = 0
    const result = await runDurableConsistencyAuditV1({ ...request(f, locale), chapterTitle: 'Current original', chapterContent: content, mode: 'deep', provider: 'openai', model: 'synthetic-facts-dossier', budget: new AgentTeamBudgetTracker('service-capacity'), call: async messages => { calls++; const t = registeredContextTranslator(locale); for (const key of ['currentFactsHeading', 'dossierKnowledge', 'dossierInventory', 'dossierTimeline'] as const) expect(messages[1].content).toContain(t(key)); expect(messages[1].content).toContain(t('dossierConflict', { subject: 'Alice', predicate: 'location' })); return '{"findings":[]}' } })
    expect(calls).toBe(1); expect(result.snapshot.projection.state).toBe('completed'); expect(result.snapshot.contract.permissions.writeTargets).toEqual([])
    expect((await db.chapters.get(f.current.chapterId))!.content).toBe(content)
    const after = await buildLongTermConsistencyDossierV1(options(f))
    // Existing retrieval preparation may rebuild derived chunks. Canonical
    // author data and its exact source references stay unchanged.
    for (const key of ['structuredFacts', 'characterKnowledge', 'currentStates', 'inventory', 'timeline'] as const) expect(after[key]).toEqual(before[key])
    expect(after.sourceRefs.filter(row => row.table !== 'retrievalChunks')).toEqual(before.sourceRefs.filter(row => row.table !== 'retrievalChunks'))
    expect(after.findings.filter(row => row.level !== 'L2-semantic')).toEqual(before.findings.filter(row => row.level !== 'L2-semantic'))
  })
  it.each(SUPPORTED_LOCALES)('%s preserves opaque protocol codes that collide with object prototype names', async locale => {
    await prepareRegisteredContextLocale(locale); const t = registeredContextTranslator(locale)
    for (const predicate of ['constructor', '__proto__', 'toString']) {
      expect(formatCurrentFactsContext([{ subjectName: 'Original subject', predicate, value: 'Original {value}' }], t)).toContain(t('currentFactRow', { subject: 'Original subject', predicate, value: 'Original {value}' }))
    }
  })
  it('keeps the compiled presentation modules passive', () => {
    for (const path of ['src/lib/fact-ledger/facts-context-text.ts', 'src/lib/memory/consistency-dossier-text.ts']) { const code = readFileSync(path, 'utf8').split('\n').filter(line => !line.startsWith('import type ')).join('\n'); expect(code).not.toMatch(/getLang|from ['"].*(?:schema|stores|consistency-dossier['"])/) }
  })
})
