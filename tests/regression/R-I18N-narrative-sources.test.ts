import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { db } from '../../src/lib/db/schema'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareRegisteredContextLocale, registeredContextTranslator, registeredContextSourceLabel } from '../../src/i18n/registered-context'
import { CONTEXT_SOURCE_BY_KEY } from '../../src/lib/registry/context-sources'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { readNarrativeSummaryContext, rebuildChapterChunks } from '../../src/lib/retrieval/retrieval'
import { LocalNarrativeIndexError, rethrowNarrativeIndexError } from '../../src/lib/retrieval/index-errors'
import { captureSummaryRowV1, formatSummaryRowV1, formatNarrativeSummaryContextV1, rollupSummaryLines } from '../../src/lib/retrieval/summary-context-text'
import { FORESHADOW_TYPE_KEYS, FORESHADOW_STATUS_KEYS, buildForeshadowTaskContext } from '../../src/lib/foreshadow/context'
import { STORY_PROGRESS_STATUS_KEYS, formatStoryProgressContext } from '../../src/lib/storyline/progress-context-text'
import { inspectStages, parseAuthorStoryStagesV1 } from '../../src/lib/types/story-arc'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { runDurableConsistencyAuditV1 } from '../../src/lib/agent/run/consistency-audit-durable'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { NARRATIVE_SOURCE_KEYS, seedNarrativeSourcesFixture } from '../fixtures/i18n/narrative-sources-fixture'
import legacy from '../fixtures/i18n/narrative-sources-legacy-v1.json'

const MODES = ['full', 'caps', 'empty'] as const
const LABELS = ['labelRetrieved', 'labelCharacterPassages', 'labelStoryTimeline', 'labelTimelineTarget', 'labelRelations', 'labelStoryArcs', 'labelStoryProgress', 'labelForeshadows'] as const
function input(f: Awaited<ReturnType<typeof seedNarrativeSourcesFixture>>, locale: typeof SUPPORTED_LOCALES[number] = 'zh-CN') {
  return { locale, projectId: f.scope.projectId, scope: f.scope, chapterId: f.current.chapterId, outlineNodeId: f.current.outlineNodeId, worldGroupId: null, storyTimelineEventId: f.targetEventId, subjectCharacterName: 'Alice' }
}
async function cache() {
  return (await db.narrativeSummaryNodes.toArray()).map(({ level, sourceChapterId, sourceOutlineNodeId, title, summary, sourceHash, status }) => ({ level, sourceChapterId, sourceOutlineNodeId, title, summary, sourceHash, status }))
}
beforeEach(async () => {
  vi.stubEnv('DEV', false); window.history.replaceState(null, '', '/')
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_NETWORK_OR_MODEL') }))
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
  await db.delete(); await db.open()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); vi.useRealTimers(); vi.restoreAllMocks(); window.history.replaceState(null, '', '/'); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('I18N · narrative source presentation', () => {
  it.each(legacy.cases)('retains the pre-migration $mode source bytes, labels, hashes and canonical cache projections', async row => {
    const f = await seedNarrativeSourcesFixture(row.mode as typeof MODES[number]), req = input(f)
    for (const segment of row.segments) {
      const source = CONTEXT_SOURCE_BY_KEY.get(segment.key)!, text = await source.read(req)
      expect(source.label).toBe(segment.label); expect(text).toBe(segment.content); expect(await sha256Text(text)).toBe(segment.hash)
    }
    expect(await CONTEXT_SOURCE_BY_KEY.get('foreshadows')!.read({ ...req, chapterId: null })).toBe(row.globalForeshadows)
    expect(await CONTEXT_SOURCE_BY_KEY.get('characterRelations')!.read({ ...req, worldGroupId: undefined })).toBe(row.allRelations)
    expect(await readNarrativeSummaryContext({ projectId: f.scope.projectId, currentChapterId: f.current.chapterId, scope: f.scope })).toBe(row.summary)
    expect(await cache()).toEqual(row.cache)
  })
  it.each(legacy.parserCases)('retains the original stage parser constraints, error bytes and extensions case $index', row => {
    expect(inspectStages(row.raw as string)).toEqual(row.inspection)
    if (row.authorError) expect(() => parseAuthorStoryStagesV1(row.raw)).toThrow(row.authorError)
    else expect(parseAuthorStoryStagesV1(row.raw)).toEqual('authorResult' in row ? row.authorResult : undefined)
  })
  it.each(SUPPORTED_LOCALES.flatMap(locale => MODES.map(mode => ({ locale, mode }))))('$locale/$mode renders all eight readers from the same originals without changing exports or caches', async ({ locale, mode }) => {
    const f = await seedNarrativeSourcesFixture(mode); await prepareRegisteredContextLocale(locale)
    const t = registeredContextTranslator(locale), req = input(f, locale), before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId)), originalCache = await db.narrativeSummaryNodes.toArray()
    const texts: Record<string, string> = {}
    for (const [index, key] of NARRATIVE_SOURCE_KEYS.entries()) {
      texts[key] = await CONTEXT_SOURCE_BY_KEY.get(key)!.read(req)
      expect(registeredContextSourceLabel(key, locale, 'UNTRANSLATED')).toBe(t(LABELS[index]))
      if (locale !== 'zh-CN') expect(texts[key]).not.toMatch(/\p{Script=Han}/u)
    }
    expect(await db.narrativeSummaryNodes.toArray()).toEqual(originalCache)
    expect(await cache()).toEqual(legacy.cases.find(row => row.mode === mode)!.cache)
    expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
    expect(texts.retrievedPassages).not.toContain('FUTURE_BODY_SECRET')
    // Character enrichment intentionally uses whole-book evidence rather than a chapter boundary.
    expect(texts.characterPassages).toContain('FUTURE_BODY_SECRET')
    expect(texts.storylineProgress).not.toContain('FUTURE_PROGRESS_SECRET')
    expect(texts.characterRelations).not.toContain('EXCLUDED_OTHER_WORLD_RELATION')
    expect(texts.retrievedPassages).toContain('Original stored derived memory {summary}')
    if (locale !== 'zh-CN' && mode !== 'caps') expect(texts.retrievedPassages).toContain(t('summaryOriginalDerived', { summary: 'Original stored derived memory {summary}' }))
    if (mode === 'empty') for (const key of ['storyTimeline', 'storyTimelineTarget', 'characterRelations', 'storyArcs', 'storylineProgress', 'foreshadows']) expect(texts[key]).toBe('')
    if (mode !== 'empty') {
      for (const key of Object.values(STORY_PROGRESS_STATUS_KEYS)) expect(texts.storylineProgress).toContain(t(key))
      expect(texts.storyArcs).toContain(t('arcMain')); expect(texts.storyArcs).toContain(t('arcSub'))
      expect(texts.storyTimelineTarget).toContain(t('timelineImportance', { value: '0' }))
      expect(texts.storyArcs).toContain('Original stage 😀'); expect(texts.storyArcs).toContain('Original event A → Original event B')
      expect(texts.foreshadows).toContain(t('foreshadowTaskPlant')); expect(texts.foreshadows).toContain(t('foreshadowTaskEcho')); expect(texts.foreshadows).toContain(t('foreshadowTaskResolve')); expect(texts.foreshadows).toContain(t('foreshadowTaskOverdue'))
    }
    if (mode === 'caps') {
      expect(texts.storyTimeline.split('\n').length-1).toBe(120); expect(texts.characterRelations.split('\n').length-1).toBe(160)
      expect(texts.storylineProgress.match(/Original cap crossing/g)).toHaveLength(40)
      expect(texts.foreshadows.match(/Original cap clue/g)).toHaveLength(40) // existing current-chapter tasks have no global 25-row cap
      const global = await CONTEXT_SOURCE_BY_KEY.get('foreshadows')!.read({ ...req, chapterId: null })
      expect(global.split('\n').length-1).toBe(25)
    }
  })
  it.each(SUPPORTED_LOCALES)('%s freezes the requested language through assembly and records full source hashes', async locale => {
    const f = await seedNarrativeSourcesFixture(), before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))
    const [result] = await Promise.all([
      assembleContext({ ...input(f, locale), sourceKeys: [...NARRATIVE_SOURCE_KEYS], inputBudgetMaxTokens: 30_000 }),
      changeLanguage(locale === 'fr' ? 'de' : 'fr'),
    ])
    expect(result.included).toEqual([...NARRATIVE_SOURCE_KEYS])
    for (const [i, segment] of result.segments.entries()) {
      expect(segment.label).toBe(registeredContextTranslator(locale)(LABELS[i]))
      expect(result.sourceEvidence!.find(row => row.key === result.included[i])!.sourceHash).toBe(await sha256Text(segment.content))
      if (locale !== 'zh-CN') expect(segment.content+segment.label).not.toMatch(/\p{Script=Han}/u)
    }
    expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
  })
  it.each(SUPPORTED_LOCALES)('%s preserves authored Han/braces/markup and never infers a fallback from a partial string', async locale => {
    const f = await seedNarrativeSourcesFixture(); await prepareRegisteredContextLocale(locale); const t = registeredContextTranslator(locale)
    const chapter = (await db.chapters.get(f.older.chapterId))!, node = (await db.narrativeSummaryNodes.toArray()).find(n => n.sourceChapterId === chapter.id)!
    const author = '作者原文 正文摘录：{summary} <tag> 😀'
    const authored = { ...chapter, summary: author }, source = { ...node, summary: author }
    expect(formatSummaryRowV1(captureSummaryRowV1(source, authored, null), t)).toContain(author)
    expect(captureSummaryRowV1(source, authored, null).kind).toBe('original')
    const unknown = { ...node, summary: '原始旧缓存 正文摘录：{text}' }
    expect(captureSummaryRowV1(unknown, chapter, null).kind).toBe('opaque-original')
    expect(formatSummaryRowV1(captureSummaryRowV1(unknown, chapter, null), t)).toContain(unknown.summary)
    await db.storyArcs.update(f.arcIds[0], { name: author })
    expect(await CONTEXT_SOURCE_BY_KEY.get('storyArcs')!.read(input(f, locale))).toContain(author)
    await db.storyTimelineEvents.update(f.targetEventId!, { description: author })
    expect(await CONTEXT_SOURCE_BY_KEY.get('storyTimelineTarget')!.read(input(f, locale))).toContain(author)
  })
  it.each(SUPPORTED_LOCALES)('%s covers every clue type/status and safe unknown codes without modifying raw fields', async locale => {
    const f = await seedNarrativeSourcesFixture(); await prepareRegisteredContextLocale(locale); const t = registeredContextTranslator(locale)
    const clues = await db.foreshadows.toArray(), before = JSON.stringify(clues)
    for (const [type, key] of Object.entries(FORESHADOW_TYPE_KEYS)) {
      const clue = { ...clues[0], type, status: 'planned' } as typeof clues[number]
      expect(buildForeshadowTaskContext([clue], { translate: t })).toContain(t(key))
    }
    for (const [status, key] of Object.entries(FORESHADOW_STATUS_KEYS)) {
      const clue = { ...clues[0], status } as typeof clues[number]
      const text = buildForeshadowTaskContext([clue], { translate: t })
      if (status === 'resolved') expect(text).toBe(''); else expect(text).toContain(t(key))
    }
    for (const code of ['constructor', '__proto__', 'toString']) {
      expect(buildForeshadowTaskContext([{ ...clues[0], type: code, status: code } as never], { translate: t })).toContain(code)
      expect(formatStoryProgressContext({ progress: [{ name: 'Original', status: code as never, note: '', entities: [] }], crossings: [], showCrossings: false }, t)).toContain(code)
    }
    expect(JSON.stringify(clues)).toBe(before); expect(f.arcIds).toHaveLength(5)
  })
  it.each(SUPPORTED_LOCALES)('%s preserves the distinction between an empty stage title and no selected stage', async locale => {
    const f = await seedNarrativeSourcesFixture(); await prepareRegisteredContextLocale(locale)
    const arc = (await db.storyArcs.get(f.arcIds[0]))!, stages = JSON.parse(arc.stages); stages[0].title = ''
    await db.storyArcs.update(arc.id!, { stages: JSON.stringify(stages) })
    const text = await CONTEXT_SOURCE_BY_KEY.get('storylineProgress')!.read(input(f, locale)), t = registeredContextTranslator(locale)
    expect(text).toContain(t('progressStoryRow', { name: arc.name, status: t('progressDormant'), stage: t('progressStageSuffix', { title: '' }), note: 'Original progress 0', entities: t('progressEntitiesSuffix', { names: ['Alice', 'Original key'].join(t('characterListSeparator')) }), recent: t('progressRecentSuffix', { title: 'Earlier original' }) }))
  })
  it.each(SUPPORTED_LOCALES)('%s keeps strict parser decisions and localized errors; unknown extension fields are retained', async locale => {
    await prepareRegisteredContextLocale(locale); const t = registeredContextTranslator(locale)
    for (const row of legacy.parserCases) {
      const result = inspectStages(row.raw as string, t); expect(result.valid).toBe(row.inspection.valid)
      if (!result.valid && locale !== 'zh-CN') expect(result.error).not.toMatch(/\p{Script=Han}/u)
      if (row.authorError) { try { parseAuthorStoryStagesV1(row.raw, t); throw new Error('ACCEPTED_INVALID') } catch (e) { expect((e as Error).message).not.toBe('ACCEPTED_INVALID'); if (locale !== 'zh-CN') expect((e as Error).message).not.toMatch(/\p{Script=Han}/u) } }
      else expect(parseAuthorStoryStagesV1(row.raw, t)).toEqual('authorResult' in row ? row.authorResult : undefined)
    }
  })
  it.each(SUPPORTED_LOCALES)('%s renders known index failures after shared jobs without translating unknown errors or dispatching a model', async locale => {
    const f = await seedNarrativeSourcesFixture(); await prepareRegisteredContextLocale(locale); const t = registeredContextTranslator(locale)
    let captured: unknown
    try { await rebuildChapterChunks({ projectId: f.scope.projectId, scope: f.scope, chapter: { ...(await db.chapters.get(f.current.chapterId))!, id: 999999 }, knownEntities: [] }) } catch (e) { captured = e }
    expect(captured).toBeInstanceOf(LocalNarrativeIndexError)
    expect(() => rethrowNarrativeIndexError(captured, t)).toThrow(t('narrativeIndexSourceMissing'))
    expect(() => rethrowNarrativeIndexError(new LocalNarrativeIndexError('source-changed'), t)).toThrow(t('narrativeIndexSourceChanged'))
    const unknown = new Error('Original vendor diagnostic 中文'); try { rethrowNarrativeIndexError(unknown, t) } catch (e) { expect(e).toBe(unknown) }
    expect(await db.agentRuns.count()).toBe(0)
  })
  it.each(SUPPORTED_LOCALES)('%s supplies the actual readonly durable deep-audit reader with native narrative blocks and unchanged author data', async locale => {
    const f = await seedNarrativeSourcesFixture(), beforeExport = await exportProjectJSON(f.scope.projectId), originalCache = await cache()
    const content = (await db.chapters.get(f.current.chapterId))!.content; let calls = 0
    const result = await runDurableConsistencyAuditV1({ ...input(f, locale), chapterTitle: 'Current original', chapterContent: content, mode: 'deep', provider: 'openai', model: 'synthetic-narrative-sources', budget: new AgentTeamBudgetTracker('service-capacity'), call: async messages => {
      calls++; const t = registeredContextTranslator(locale)
      for (const key of ['timelineHeading', 'relationsHeading', 'arcsHeading', 'progressStoryHeading', 'foreshadowTaskHeading', 'summaryHeading', 'retrievedHeading'] as const) expect(messages[1].content).toContain(t(key))
      expect(messages[1].content).not.toContain('FUTURE_BODY_SECRET'); expect(messages[1].content).not.toContain('FUTURE_PROGRESS_SECRET')
      return '{"findings":[]}'
    } })
    expect(calls).toBe(1); expect(result.snapshot.projection.state).toBe('completed'); expect(result.snapshot.contract.permissions.writeTargets).toEqual([])
    expect((await db.chapters.get(f.current.chapterId))!.content).toBe(content); expect(await cache()).toEqual(originalCache)
    const afterExport = await exportProjectJSON(f.scope.projectId)
    const changed = Object.keys(beforeExport).filter(key => JSON.stringify(beforeExport[key as keyof typeof beforeExport]) !== JSON.stringify(afterExport[key as keyof typeof afterExport]))
    expect(changed).toEqual(['agentConversations', 'agentEvents', 'agentRuns', 'agentRunEvents', 'agentRunCheckpoints', 'agentRunArtifacts'])
  })
  it('keeps presentation modules passive and retains rollup boundaries without altering input', () => {
    const lines = ['A'.repeat(1000), 'B'.repeat(1000)], copy = [...lines]
    expect(rollupSummaryLines(lines, 1200)).toBe('A'.repeat(1000)+'\n'+'B'.repeat(200)+'…'); expect(lines).toEqual(copy)
    expect(formatNarrativeSummaryContextV1({ prior: [], volume: [], recent: [] })).toBe('')
    for (const path of ['src/lib/narrative/context-text.ts', 'src/lib/retrieval/summary-context-text.ts', 'src/lib/retrieval/index-errors.ts', 'src/lib/foreshadow/context.ts', 'src/lib/storyline/progress-context-text.ts']) {
      const code = readFileSync(path, 'utf8').split('\n').filter(line => !line.startsWith('import type ')).join('\n')
      expect(code).not.toMatch(/getLang|from ['"].*(?:schema|stores|registered-context['"])/)
    }
  })
})
