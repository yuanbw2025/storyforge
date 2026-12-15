import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { runDurableConsistencyAuditV1 } from '../../src/lib/agent/run/consistency-audit-durable'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../src/i18n/registered-context'
import { DETAILED_SCENE_TASK_LABEL_KEYS } from '../../src/i18n/registered-context-source'
import { DETAILED_SCENE_TASK_FIELDS, normalizeDetailedScenes } from '../../src/lib/types/detailed-outline'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { prepareContinuityContext } from '../../src/lib/ai/chapter-memory/continuity-context'
import { localizePreparedContinuityContext } from '../../src/lib/ai/chapter-memory/continuity-text'
import { formatHandoff } from '../../src/lib/ai/chapter-memory/handoff-format'
import { loadChapterPlanSnapshot } from '../../src/lib/ai/chapter-memory/plan-reconciliation'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { seedPlanningContinuityFixture, PLANNING_CONTINUITY_SOURCES } from '../fixtures/i18n/planning-continuity-fixture'
import legacy from '../fixtures/i18n/planning-context-legacy-v1.json'

prepareLanguageSwitches()

const MODES = ['cross', 'same', 'default'] as const
const CONTINUITY_KEYS = ['previousChapterEnding', 'chapterContinuityHandoff', 'previousPlanReconciliation', 'recentChapterSummaries']
function texts(value: Awaited<ReturnType<typeof prepareContinuityContext>>) {
  return { previousTailText: value.previousTailText, handoffText: value.handoffText, planReconciliationText: value.planReconciliationText, recentSummariesText: value.recentSummariesText, memoryRebuildCandidateIds: value.memoryRebuildCandidateIds, anomalies: value.anomalies }
}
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

describe('I18N · planning and frozen continuity source presentation', () => {
  it.each(legacy.cases)('preserves actual pre-migration $mode source bytes, handoff order and canonical plan hash', async row => {
    const f = await seedPlanningContinuityFixture(row.mode as typeof MODES[number])
    const prepared = await prepareContinuityContext({ projectId: f.scope.projectId, scope: f.scope, chapterId: f.current.chapterId })
    expect(texts(prepared)).toEqual(row.texts); expect(await hashCanonicalValue(texts(prepared))).toBe(row.textsHash)
    expect(formatHandoff(f.handoff)).toEqual(row.handoffLines)
    expect(f.plan.planSourceHash).toBe(row.planHash)
    const assembled = await assembleContext({ projectId: f.scope.projectId, scope: f.scope, chapterId: f.current.chapterId, outlineNodeId: f.current.outlineNodeId, worldGroupId: f.worldGroupId, sourceKeys: [...PLANNING_CONTINUITY_SOURCES] })
    expect(assembled.included).toEqual(row.segments.map(segment => segment.key))
    for (const [index, segment] of assembled.segments.entries()) {
      expect({ label: segment.label, content: segment.content }).toEqual({ label: row.segments[index].label, content: row.segments[index].content })
      expect(await sha256Text(segment.content)).toBe(row.segments[index].hash)
    }
  })
  it.each(legacy.sceneErrors)('retains the exact pre-migration scene guard: $name', row => {
    expect(() => normalizeDetailedScenes(structuredClone(row.value))).toThrow(row.message)
  })
  it('covers every registered scene task and preserves parser values, optional fields and reference identity', () => {
    expect(Object.keys(DETAILED_SCENE_TASK_LABEL_KEYS).sort()).toEqual(DETAILED_SCENE_TASK_FIELDS.map(field => field.key).sort())
  })
  it.each(SUPPORTED_LOCALES.flatMap(locale => MODES.map(mode => ({ locale, mode }))))('$locale/$mode localizes all eight registered sources while preserving originals, canonical order, freshness and DB export', async ({ locale, mode }) => {
    const f = await seedPlanningContinuityFixture(mode), scope = f.scope
    await prepareRegisteredContextLocale(locale); setLang(locale)
    const t = registeredContextTranslator(locale), before = await hashCanonicalValue(await exportProjectJSON(scope.projectId))
    const planBefore = await loadChapterPlanSnapshot(scope.projectId, f.current.chapterId, scope)
    const prepared = await prepareContinuityContext({ projectId: scope.projectId, scope, chapterId: f.current.chapterId })
    const snapshotBefore = await hashCanonicalValue(prepared)
    const result = await assembleContext({ locale, projectId: scope.projectId, scope, chapterId: f.current.chapterId, outlineNodeId: f.current.outlineNodeId, worldGroupId: f.worldGroupId, sourceKeys: [...PLANNING_CONTINUITY_SOURCES], continuitySnapshot: prepared })
    expect(result.included).toEqual([...PLANNING_CONTINUITY_SOURCES])
    expect(await hashCanonicalValue(prepared)).toBe(snapshotBefore)
    expect(await hashCanonicalValue(await exportProjectJSON(scope.projectId))).toBe(before)
    expect((await loadChapterPlanSnapshot(scope.projectId, f.current.chapterId, scope)).planSourceHash).toBe(planBefore.planSourceHash)
    if (locale !== 'zh-CN') expect(JSON.stringify(result.segments)).not.toMatch(/\p{Script=Han}/u)
    for (const value of ['Current {title}', 'Original current chapter plan', 'Original scene 😀', 'Original {summary}', 'Original entry', 'Original choice', 'Original author note', 'Original {rule} A', 'Original rule B', 'Original {body} 😀 action accepted.', 'Original {action} <tag> 😀', 'Original confirmed progress', 'Original next impact', 'Earlier original summary.']) expect(result.text).toContain(value)
    expect(result.text).toContain(t('volumeOutlineMissing')); expect(result.text).toContain(t('outlineSummaryMissing'))
    expect(result.text).toContain(t('reconciliationHeading', { status: t(mode === 'same' ? 'reconciliationHandled' : 'reconciliationPending') }))
    expect(result.text).toContain(t('detailTaskEntry')); expect(result.text).toContain(t('handoffQuote', { quote: f.handoff.evidenceQuotes[0].quote }))
    const summaries = result.segments[result.included.indexOf('recentChapterSummaries')].content
    if (mode === 'cross') expect(summaries).not.toContain('Prior original summary.')
    else expect(summaries).toContain('Prior original summary.')
    expect(result.text).toContain(mode === 'default' ? t('continuityDefaultWorld') : 'Original A')
    for (const [index, segment] of result.segments.entries()) expect(result.sourceEvidence!.find(value => value.key === result.included[index])!.sourceHash).toBe(await sha256Text(segment.content))
    expect(normalizeDetailedScenes(f.detail.scenes, t)).toBe(f.detail.scenes)
    for (const row of legacy.sceneErrors) {
      let message = ''
      try { normalizeDetailedScenes(structuredClone(row.value), t); throw new Error('Guard was bypassed') } catch (error) { message = (error as Error).message }
      expect(message).not.toBe('Guard was bypassed'); if (locale !== 'zh-CN') expect(message).not.toMatch(/\p{Script=Han}/u)
    }
  })
  it.each(SUPPORTED_LOCALES)('%s localizes real duplicate/corrupt scene reads and the explicit manual tail without changing source admission', async locale => {
    const f = await seedPlanningContinuityFixture(), scope = f.scope
    await prepareRegisteredContextLocale(locale)
    const t = registeredContextTranslator(locale)
    const input = { locale, projectId: scope.projectId, scope, chapterId: f.current.chapterId, outlineNodeId: f.current.outlineNodeId, worldGroupId: f.worldGroupId, sourceKeys: ['detailedOutline'] }
    const duplicate = await db.detailedOutlines.add({ ...await db.detailedOutlines.get(f.detailId), id: undefined } as never)
    await expect(assembleContext(input)).rejects.toThrow(t('detailDuplicate'))
    await db.detailedOutlines.delete(duplicate)
    await db.detailedOutlines.update(f.detailId, { scenes: '[]' as never })
    await expect(assembleContext(input)).rejects.toThrow(t('detailScenesArray'))
    await db.detailedOutlines.update(f.detailId, { scenes: f.detail.scenes })
    const original = 'Original manual tail 😀 {heading}'
    const result = await assembleContext({ locale, projectId: scope.projectId, scope, sourceKeys: ['previousChapterEnding'], previousChapterEnding: original })
    expect(result.text).toBe(t('previousEndingHeading')+'\n'+original)
  })
  it.each(SUPPORTED_LOCALES)('%s reaches the registered durable audit with native planning/continuity wrappers and one readonly callback', async locale => {
    const f = await seedPlanningContinuityFixture(), scope = f.scope
    let calls = 0
    const result = await runDurableConsistencyAuditV1({ locale, scope, chapterId: f.current.chapterId, outlineNodeId: f.current.outlineNodeId, worldGroupId: f.worldGroupId, chapterTitle: 'Current {title}', chapterContent: f.current.content, mode: 'deep', provider: 'openai', model: 'synthetic-planning', budget: new AgentTeamBudgetTracker('economy'), call: async messages => {
      calls++
      const t = registeredContextTranslator(locale), user = messages[1].content
      for (const key of ['chapterOutlineHeading', 'detailHeading', 'detailTaskGoal', 'handoffEvidence', 'continuitySummariesHeading'] as const) expect(user).toContain(t(key, key === 'handoffEvidence' ? { text: '' } : undefined))
      expect(user).toContain(t('reconciliationHeading', { status: t('reconciliationPending') }))
      expect(user).toContain('Original {action} <tag> 😀'); expect(user).toContain('Original new constraint')
      return '{"findings":[]}'
    } })
    expect(calls).toBe(1); expect(result.snapshot.projection.state).toBe('completed')
    expect(result.snapshot.contract.permissions.writeTargets).toEqual([])
    expect((await db.chapters.get(f.current.chapterId))!.content).toBe(f.current.content)
    expect((await loadChapterPlanSnapshot(scope.projectId, f.previous.chapterId, scope)).planSourceHash).toBe(f.plan.planSourceHash)
  })
  it('rerenders the same frozen material in all six languages with the DB closed and no mutation or refreshed source version', async () => {
    const f = await seedPlanningContinuityFixture(), scope = f.scope
    const prepared = await prepareContinuityContext({ projectId: scope.projectId, scope, chapterId: f.current.chapterId })
    await Promise.all(SUPPORTED_LOCALES.map(locale => prepareRegisteredContextLocale(locale)))
    const before = await hashCanonicalValue(prepared); db.close()
    for (const locale of SUPPORTED_LOCALES) {
      const result = localizePreparedContinuityContext(prepared, scope, f.current.chapterId, locale, registeredContextTranslator(locale))
      expect(result.presentation).toBe(prepared.presentation)
      expect(result.current).toBe(prepared.current); expect(result.predecessor).toBe(prepared.predecessor)
      expect(result.handoffText).toContain('Original {action} <tag> 😀')
      if (locale !== 'zh-CN') expect(JSON.stringify(texts(result))).not.toMatch(/\p{Script=Han}/u)
    }
    expect(await hashCanonicalValue(prepared)).toBe(before)
  })
  it.each(SUPPORTED_LOCALES)('%s rejects wrong origins/versions and never guesses legacy opaque system text', async locale => {
    const f = await seedPlanningContinuityFixture(), scope = f.scope
    await prepareRegisteredContextLocale(locale)
    const t = registeredContextTranslator(locale), prepared = await prepareContinuityContext({ projectId: scope.projectId, scope, chapterId: f.current.chapterId })
    const base = { locale, projectId: scope.projectId, scope, chapterId: f.current.chapterId, worldGroupId: f.worldGroupId, sourceKeys: CONTINUITY_KEYS }
    const wrong = structuredClone(prepared); wrong.presentation!.origin.workId++
    await expect(assembleContext({ ...base, continuitySnapshot: wrong })).rejects.toThrow(t('continuitySnapshotScope'))
    const oldChapter = structuredClone(prepared); oldChapter.presentation!.origin.chapterId++
    await expect(assembleContext({ ...base, continuitySnapshot: oldChapter })).rejects.toThrow(t('continuitySnapshotScope'))
    const invalid = structuredClone(prepared); invalid.presentation!.version = 99 as never
    await expect(assembleContext({ ...base, continuitySnapshot: invalid })).rejects.toThrow(t('continuitySnapshotInvalid'))
    const opaque = { ...prepared, presentation: undefined, previousTailText: 'Opaque retained source' }
    if (locale === 'zh-CN') expect((await assembleContext({ ...base, continuitySnapshot: opaque })).text).toContain(opaque.previousTailText)
    else await expect(assembleContext({ ...base, continuitySnapshot: opaque })).rejects.toThrow(t('continuitySnapshotLegacy'))
    const empty = { ...opaque, previousTailText: '', handoffText: '', planReconciliationText: '', recentSummariesText: '' }
    expect((await assembleContext({ ...base, continuitySnapshot: empty })).text).toBe('')
  })
  it('clones supplied structured material before its first await, even when the caller changes language/data immediately', async () => {
    const f = await seedPlanningContinuityFixture(), scope = f.scope
    const prepared = await prepareContinuityContext({ projectId: scope.projectId, scope, chapterId: f.current.chapterId })
    const pending = assembleContext({ locale: 'de', projectId: scope.projectId, scope, chapterId: f.current.chapterId, worldGroupId: f.worldGroupId, sourceKeys: CONTINUITY_KEYS, continuitySnapshot: prepared })
    prepared.presentation!.previousTail = 'CALLER_MUTATED_TAIL'; prepared.presentation!.recentSummaries[0].summary = 'CALLER_MUTATED_SUMMARY'; setLang('fr')
    const result = await pending
    expect(result.text).not.toContain('CALLER_MUTATED'); expect(result.text).toContain('Earlier original summary.')
    expect(result.text).toContain(registeredContextTranslator('de')('continuitySummariesHeading'))
  })
  it('collects only verified memory/current reconciliation and keeps rebuild choices unchanged after source edits', async () => {
    const f = await seedPlanningContinuityFixture(), scope = f.scope
    const original = await prepareContinuityContext({ projectId: scope.projectId, scope, chapterId: f.current.chapterId })
    await db.chapters.update(f.previous.chapterId, { content: '<p>New original body.</p>' })
    const current = await prepareContinuityContext({ projectId: scope.projectId, scope, chapterId: f.current.chapterId })
    expect(current.handoffText).toBe(''); expect(current.planReconciliationText).toBe(''); expect(current.presentation!.handoff).toBeNull(); expect(current.presentation!.reconciliation).toBeNull()
    expect(current.memoryRebuildCandidateIds).toContain(f.previous.chapterId)
    await prepareRegisteredContextLocale('en')
    const retained = localizePreparedContinuityContext(original, scope, f.current.chapterId, 'en', registeredContextTranslator('en'))
    expect(retained.previousTailText).toContain('Original {body} 😀'); expect(retained.previousTailText).not.toContain('New original body.')
  })
})
