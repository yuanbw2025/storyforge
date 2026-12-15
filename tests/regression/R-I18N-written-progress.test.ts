import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { db } from '../../src/lib/db/schema'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareRegisteredContextLocale, registeredContextTranslator, registeredContextSourceLabel } from '../../src/i18n/registered-context'
import { CONTEXT_SOURCE_BY_KEY } from '../../src/lib/registry/context-sources'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { formatOutlineAnalysisContext, formatWrittenAnalysisExcerpt, formatWrittenProgressContext, formatWrittenProgressEntry } from '../../src/lib/outline/planning-context-text'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { seedWrittenProgressFixture, WRITTEN_PROGRESS_SOURCES } from '../fixtures/i18n/written-progress-fixture'
import legacy from '../fixtures/i18n/written-progress-legacy-v1.json'

prepareLanguageSwitches(['de', 'fr'])

beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_NETWORK_OR_MODEL') }))
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
  await db.delete(); await db.open()
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); vi.useRealTimers(); vi.restoreAllMocks()
  window.history.replaceState(null, '', '/'); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
function input(f: Awaited<ReturnType<typeof seedWrittenProgressFixture>>, locale: typeof SUPPORTED_LOCALES[number] = 'zh-CN') {
  return { locale, projectId: f.scope.projectId, scope: f.scope, chapterId: f.current.chapterId, outlineNodeId: f.current.outlineNodeId, worldGroupId: null }
}

describe('I18N · written progress and original analysis sources', () => {
  it.each(legacy.cases)('keeps actual pre-migration $mode bytes and source labels exactly', async row => {
    const f = await seedWrittenProgressFixture(row.mode as 'normal' | 'caps')
    for (const segment of row.segments) {
      const source = CONTEXT_SOURCE_BY_KEY.get(segment.key)!, text = await source.read(input(f))
      expect(source.label).toBe(segment.label); expect(text).toBe(segment.content)
      expect(await sha256Text(text)).toBe(segment.hash)
    }
    const previous = await CONTEXT_SOURCE_BY_KEY.get('writtenChapterProgress')!.read({ ...input(f), outlineNodeId: f.previous.outlineNodeId })
    expect(previous).toBe(row.previous); expect(await sha256Text(previous)).toBe(row.previousHash)
  })
  it.each(SUPPORTED_LOCALES)('%s uses native labels/types/wrappers on all three actual registered readers and preserves every original/source hash/export', async locale => {
    const f = await seedWrittenProgressFixture(), request = input(f, locale)
    const before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))
    const pending = assembleContext({ ...request, sourceKeys: [...WRITTEN_PROGRESS_SOURCES] })
    setLang(locale === 'fr' ? 'de' : 'fr')
    const result = await pending, t = registeredContextTranslator(locale)
    expect(result.included).toEqual([...WRITTEN_PROGRESS_SOURCES])
    expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
    const expectedLabels = ['labelOutlineAnalysis', 'labelWrittenAnalysis', 'labelWrittenProgress'] as const
    for (const [index, segment] of result.segments.entries()) {
      expect(segment.label).toBe(t(expectedLabels[index]))
      expect(result.sourceEvidence!.find(row => row.key === result.included[index])!.sourceHash).toBe(await sha256Text(segment.content))
      if (locale !== 'zh-CN') expect(segment.label+segment.content).not.toMatch(/\p{Script=Han}/u)
    }
    for (const key of ['analysisVolumeType', 'analysisArcType', 'analysisBlockType', 'analysisChapterType', 'progressBoundary'] as const) expect(result.text).toContain(t(key))
    for (const text of ['Original arc 😀', 'Original block summary', 'Verified {title}', 'Original verified summary 😀', 'Original {action} <tag> 😀', 'Original beginning', 'Original ending']) expect(result.text).toContain(text)
    expect(result.text).not.toContain('EXCLUDED_OTHER_WORLD_BODY'); expect(result.text).not.toContain('Excluded other volume')
    const progress = result.segments[2].content
    expect(progress).not.toContain('Stale summary must not be used'); expect(progress).not.toContain('Original stale-body revision.')
    expect(progress).toContain('Original deviation 6'); expect(progress).not.toContain('Original deviation 7')
    expect(progress).not.toContain('Original capped constraint'); expect(progress).not.toContain('Original capped impact')
    expect(progress).toContain(t('progressExcerpt', { text: 'Original beginning '+ 'Middle '.repeat(100)+' Original ending' }).slice(0, 30))
    const previous = await CONTEXT_SOURCE_BY_KEY.get('writtenChapterProgress')!.read({ ...request, outlineNodeId: f.previous.outlineNodeId })
    expect(previous).toContain(t('progressConfirmed', { text: 'Original confirmed progress' }))
    expect(previous).not.toContain(t('progressReconciliation', { text: '' }))
  })
  it.each(SUPPORTED_LOCALES)('%s retains forty-chapter, six-delta, eight-handoff and original analysis character caps/order', async locale => {
    const f = await seedWrittenProgressFixture('caps'); await prepareRegisteredContextLocale(locale)
    const t = registeredContextTranslator(locale), progress = await CONTEXT_SOURCE_BY_KEY.get('writtenChapterProgress')!.read(input(f, locale))
    expect(progress.split('\n- ').length-1).toBe(40)
    expect(progress).toContain('Cap chapter 36'); expect(progress).not.toContain('Cap chapter 37')
    expect(progress).toContain(t('progressHandoff', { text: '' })); expect(progress).not.toContain(t('handoffNextIntent', { text: '' }))
    const written = await CONTEXT_SOURCE_BY_KEY.get('writtenChapters')!.read(input(f, locale))
    // Existing Chapter.order sort for analysis is deliberately distinct from canonical progress order.
    expect(written.indexOf('Current {title}')).toBeLessThan(written.indexOf('Prior original 😀'))
    expect(written.indexOf('Cap chapter 45')).toBeLessThan(written.indexOf('Cap chapter 44'))
    expect(written).toContain('CAP_38_'); expect(written).not.toContain('CAP_37_')
    expect(written).not.toContain('x'.repeat(3001))
    const excerptBodies = written.split('\n\n').map(section => section.slice(section.indexOf('\n')+1))
    expect(excerptBodies.reduce((n, text) => n+text.length, 0)).toBe(24_000)
  })
  it.each(SUPPORTED_LOCALES)('%s preserves literal authored Han/placeholders and never reads another Work or world', async locale => {
    const f = await seedWrittenProgressFixture(), raw = '原始作者 {text} <tag> 😀'
    await db.outlineNodes.update(f.current.outlineNodeId, { title: raw, summary: raw })
    await db.chapters.update(f.current.chapterId, { title: raw, content: `<p>${raw}</p>` })
    const other = await seedCurrentWorkspace('Other original work')
    await db.outlineNodes.add(stampNewRecord(other.scope, 'outlineNodes', { projectId: other.scope.projectId, parentId: null, type: 'volume', title: 'EXCLUDED_OTHER_WORK', summary: 'EXCLUDED_OTHER_WORK', order: 0, createdAt: 1, updatedAt: 1 }, { owner: 'work' }))
    await prepareRegisteredContextLocale(locale)
    for (const key of WRITTEN_PROGRESS_SOURCES) {
      const source = CONTEXT_SOURCE_BY_KEY.get(key)!, text = await source.read(input(f, locale))
      expect(text).toContain(key === 'writtenChapters' ? '原始作者 {text}' : raw)
      expect(text).not.toContain('EXCLUDED_OTHER_WORK'); expect(text).not.toContain('EXCLUDED_OTHER_WORLD_BODY')
      if (key === 'writtenChapterProgress') {
        expect(await source.read({ ...input(f, locale), outlineNodeId: 999999 })).toBe('')
        expect(await source.read({ ...input(f, locale), outlineNodeId: f.other.outlineNodeId })).toBe('')
        expect(await source.read({ ...input(f, locale), outlineNodeId: null })).toBe('')
      }
    }
  })
  it.each(SUPPORTED_LOCALES)('%s renders already captured material with DB closed, preserving input and opaque unknown type values', async locale => {
    await prepareRegisteredContextLocale(locale); const t = registeredContextTranslator(locale)
    const f = await seedWrittenProgressFixture(), p = { ordinal: '999', title: '原文 {title}', count: '8000', memorySummary: '原文 {text}', handoff: f.handoff, reconciliation: (await db.chapters.get(f.previous.chapterId))!.planReconciliation!, excerpt: '原文 😀' }, before = JSON.stringify(p)
    db.close()
    const text = formatWrittenProgressContext('Original volume', [formatWrittenProgressEntry(p, t)], t)
    expect(text).toContain(t('progressChapter', { ordinal: '999', title: p.title, count: '8000' }))
    expect(text).toContain(p.memorySummary); expect(text).toContain('Original {action} <tag> 😀')
    expect(formatWrittenAnalysisExcerpt(p.title, p.excerpt, t)).toBe(t('analysisExcerptHeading', { title: p.title })+'\n'+p.excerpt)
    expect(formatOutlineAnalysisContext([{ type: 'opaque-type' as never, title: p.title, summary: '' }], t)).toContain('[opaque-type] '+p.title)
    expect(JSON.stringify(p)).toBe(before)
    expect(registeredContextSourceLabel('writtenChapterProgress', locale, 'WRONG_FALLBACK')).toBe(t('labelWrittenProgress'))
  })
  it('keeps pure presentation free of DB, locale-store, loader and source-selection imports', () => {
    const source = readFileSync('src/lib/outline/planning-context-text.ts', 'utf8')
    expect(source.split('\n').filter(line => !line.startsWith('import type ')).join('\n')).not.toMatch(/getLang|from ['"].*(?:schema|stores|registered-context['"])/)
  })
})
