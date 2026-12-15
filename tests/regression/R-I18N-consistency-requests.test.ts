import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { prepareProseGenerationLocale, translateProseGeneration } from '../../src/i18n/prose-generation'
import { buildConsistencyAuditPrompt, consistencyAuditEvidenceOffsetV1, CONSISTENCY_AUDIT_PROMPT_VERSION_V1, parseConsistencyAuditResult } from '../../src/lib/ai/adapters/consistency-audit-adapter'
import { formatCognitionCatalog } from '../../src/lib/knowledge-ledger/knowledge-ledger'
import { formatLifecycleCatalog } from '../../src/lib/consistency/lifecycle-boundary'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import legacy from '../fixtures/i18n/consistency-request-legacy-v1.json'

prepareLanguageSwitches(['es', 'fr'])

beforeEach(() => { vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1') })
afterEach(() => { setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.unstubAllEnvs() })
describe('I18N · consistency instructions and citation coordinates', () => {
  it.each(legacy.cases.map((row, index) => ({ row, index })))('preserves genuine old Chinese request $index and its evidence offset', async ({ row }) => {
    const input = row.input as Parameters<typeof buildConsistencyAuditPrompt>[0]
    expect(await hashCanonicalValue(buildConsistencyAuditPrompt(input))).toBe(row.messagesHash)
    expect(consistencyAuditEvidenceOffsetV1(input.chapterTitle)).toBe(row.evidenceOffset)
    expect(await hashCanonicalValue(buildConsistencyAuditPrompt({ ...input, locale: 'zh-CN' }))).toBe(row.messagesHash)
  })

  it.each(SUPPORTED_LOCALES.flatMap(locale => (['fast', 'deep'] as const).map(mode => ({ locale, mode }))))('$locale/$mode translates the full contract while preserving closed references and exact text', async ({ locale, mode }) => {
    await prepareProseGenerationLocale(locale)
    const chapter = 'One key remained.\nAfter using it, two keys remained. 😀 {anchors}'
    const text = '[observation#1234] Only one key exists.'
    const cognition = formatCognitionCatalog([{ characterId: 1234, knowledgeKey: 'key-count', characterName: 'Robin', statement: 'One key exists.' }], { heading: translateProseGeneration(locale, 'consistencyCognitionHeading') })
    const lifecycle = formatLifecycleCatalog([{ characterId: 5678, characterName: 'Alex', status: 'dead', factId: 9000, effectiveChapterId: 1 }], { heading: translateProseGeneration(locale, 'consistencyLifecycleHeading') })
    const input = { locale, mode, chapterTitle: 'Gate 😀 {focus}', chapterContent: chapter, evidenceContext: text, cognitionCatalog: cognition, lifecycleCatalog: lifecycle, citationSources: [{ sourceType: 'observation' as const, sourceId: 1234, sourceKey: 'itemLedger' as const, versionHash: 'a'.repeat(64), start: 0, end: text.length, text }] }
    const before = structuredClone(input)
    const messages = buildConsistencyAuditPrompt(input)
    expect(input).toEqual(before)
    expect(messages[0].content).toContain(CONSISTENCY_AUDIT_PROMPT_VERSION_V1)
    expect(messages[0].content).toContain(translateProseGeneration(locale, mode === 'fast' ? 'consistencyFocusFast' : 'consistencyFocusDeep'))
    expect(messages[0].content.match(/^\d+\. /gm)).toHaveLength(10)
    const shape = JSON.parse(messages[0].content.split('\n')[3])
    expect(Object.keys(shape)).toEqual(['findings', 'cognitionReferences', 'lifecycleReferences'])
    expect(shape.findings[0]).toMatchObject({ severity: 'hard|risk|unknown', evidence: [{ sourceType: 'chapter|observation|canon', sourceId: 0 }] })
    expect(shape.lifecycleReferences[0]).toMatchObject({ activityType: 'normal-activity', characterId: 1 })
    const body = messages[1].content
    const offset = consistencyAuditEvidenceOffsetV1(input.chapterTitle, locale)
    expect(body.slice(offset, offset + text.length)).toBe(text)
    for (const original of [input.chapterTitle, chapter, cognition, lifecycle, 'observation', '1234', 'characterId=5678', 'canonFactId=9000', 'status=dead']) expect(body).toContain(original)
    expect(body).toContain(JSON.stringify([{ anchorId: 'p1', text: chapter.split('\n')[0] }, { anchorId: 'p2', text: chapter.split('\n')[1] }]))
    if (locale !== 'zh-CN') expect(JSON.stringify(messages)).not.toMatch(/\p{Script=Han}/u)
    const finding = { category: 'Original model category', severity: 'hard', anchorId: 'p2', reason: 'Original model reason', evidence: [{ sourceType: 'observation', sourceId: 1234, quote: 'Only one key exists.' }] }
    const parse = (value: unknown) => parseConsistencyAuditResult({ mode, chapterContent: chapter, chapterVersionHash: 'b'.repeat(64), sources: input.citationSources, raw: JSON.stringify({ findings: [value] }) })
    expect(parse(finding)?.findings[0]).toMatchObject({ severity: 'hard', quote: chapter.split('\n')[1], reason: finding.reason, evidence: [{ quote: 'Only one key exists.', sourceId: 1234, position: { start: text.indexOf('Only'), end: text.length } }] })
    expect(parse({ ...finding, evidence: [{ ...finding.evidence[0], sourceId: 1235 }] })).toBeNull()
    expect(parse({ ...finding, anchorId: 'invented' })).toBeNull()
    const parsed = parseConsistencyAuditResult({ mode, chapterContent: chapter, chapterVersionHash: 'b'.repeat(64), sources: input.citationSources, raw: JSON.stringify({ findings: [{ category: 'Resource balance', severity: 'hard', anchorId: 'p2', reason: 'The recorded balance needs checking.', evidence: [{ sourceType: 'chapter', sourceId: 0, anchorId: 'p1' }, { sourceType: 'observation', sourceId: 1234, quote: 'Only one key exists.' }] }] }) })
    expect(parsed?.findings[0]).toMatchObject({ severity: 'hard', quote: chapter.split('\n')[1], evidence: [{ quote: chapter.split('\n')[0] }, { sourceId: 1234, quote: 'Only one key exists.' }] })
    expect(parseConsistencyAuditResult({ mode, chapterContent: chapter, chapterVersionHash: 'b'.repeat(64), sources: input.citationSources, raw: JSON.stringify({ findings: [{ category: 'Resource', severity: 'hard', anchorId: 'invented', reason: 'Invalid identity.', evidence: [] }] }) })).toBeNull()
  })

  it.each(SUPPORTED_LOCALES)('%s uses local empty-set instructions without altering authored Chinese or placeholder-like input', async locale => {
    await prepareProseGenerationLocale(locale)
    expect(formatCognitionCatalog([], { heading: translateProseGeneration(locale, 'consistencyCognitionHeading') })).toBe('')
    expect(formatLifecycleCatalog([], { heading: translateProseGeneration(locale, 'consistencyLifecycleHeading') })).toBe('')
    const messages = buildConsistencyAuditPrompt({ locale, mode: 'fast', chapterTitle: '作者原名 {title}', chapterContent: '作者原稿 {anchors}', evidenceContext: '作者资料 {focus}' })
    for (const original of ['作者原名 {title}', '作者原稿 {anchors}', '作者资料 {focus}']) expect(messages[1].content).toContain(original)
    for (const key of ['consistencyCognitionEmpty', 'consistencyLifecycleEmpty'] as const) expect(messages[1].content).toContain(translateProseGeneration(locale, key))
    setLang(locale === 'fr' ? 'es' : 'fr')
    expect(buildConsistencyAuditPrompt({ locale, mode: 'fast', chapterTitle: '作者原名 {title}', chapterContent: '作者原稿 {anchors}', evidenceContext: '作者资料 {focus}' })).toEqual(messages)
  })

  it('contains no unregistered owned Han in the complete audit adapter', () => {
    const path = 'src/lib/ai/adapters/consistency-audit-adapter.ts'
    const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true)
    const literals: string[] = []
    function visit(node: ts.Node) {
      if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) if (/\p{Script=Han}/u.test(node.text)) literals.push(node.text)
      ts.forEachChild(node, visit)
    }
    visit(file)
    expect(literals).toEqual([])
  })

  it('retains legacy catalog headings and closed-set limits while translating only their display heading', () => {
    const cognition = Array.from({ length: 161 }, (_, index) => ({ characterId: index + 1000, knowledgeKey: `knowledge-${index}`, characterName: 'Original name', statement: 'Original statement {heading}' }))
    const lifecycle = Array.from({ length: 121 }, (_, index) => ({ characterId: index + 2000, characterName: 'Original name', status: 'dead' as const, factId: index + 3000, effectiveChapterId: null }))
    expect(formatCognitionCatalog(cognition)).toBe(formatCognitionCatalog(cognition, { heading: translateProseGeneration('zh-CN', 'consistencyCognitionHeading') }))
    expect(formatLifecycleCatalog(lifecycle)).toBe(formatLifecycleCatalog(lifecycle, { heading: translateProseGeneration('zh-CN', 'consistencyLifecycleHeading') }))
    const known = formatCognitionCatalog(cognition, { heading: 'SYNTHETIC_HEADING' }), dead = formatLifecycleCatalog(lifecycle, { heading: 'SYNTHETIC_HEADING' })
    expect(known.split('\n')).toHaveLength(161)
    expect(dead.split('\n')).toHaveLength(121)
    expect(known).toContain('characterId=1159 | knowledgeKey=knowledge-159 | Original name | Original statement {heading}')
    expect(known).not.toContain('knowledge-160')
    expect(dead).toContain('characterId=2119 | Original name | status=dead | canonFactId=3119')
    expect(dead).not.toContain('canonFactId=3120')
    expect(formatCognitionCatalog([], { heading: 'SYNTHETIC_HEADING' })).toBe('')
    expect(formatLifecycleCatalog([], { heading: 'SYNTHETIC_HEADING' })).toBe('')
  })
})
