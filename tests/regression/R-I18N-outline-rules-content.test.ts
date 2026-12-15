import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { OUTLINE_RULES_CONTENT_CATALOGS, captureOutlineRulesContentV1, outlineRulesContentTextV1, OutlineRulesVolumeAdoptionErrorV1 } from '../../src/i18n/outline-rules-content-source'
import { captureOutlineRulesInstructionVersionV1, outlineRulesGenerationTranslator } from '../../src/i18n/outline-rules-generation'
import { authorSaveFailureText } from '../../src/i18n/author-save'
import { outlineRulesContentCasesV1 } from '../helpers/outline-rules-content-cases'
import { seedOutlineRulesLanguageFixture, outlineRulesSyntheticOutput } from '../fixtures/i18n/outline-rules-language-fixture'
import { parseCharacterRevisionOutput } from '../../src/lib/story-planning/character-revision'
import { parseCharacterRevisionCandidateDraftV1, prepareCharacterRevisionCopilotV1, decideCharacterRevisionCandidateV1, serializeCharacterRevisionCandidateV1 } from '../../src/lib/agent/character-revision-copilot'
import { adoptCharacterDrivenVolumes } from '../../src/lib/story-planning/character-driven-adoption'
import * as scopes from '../../src/lib/workspace/scope'
import * as adoption from '../../src/lib/registry/adopt'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { restoreMasterAgentCandidatesV1 } from '../../src/lib/agent/run/master-durable'
import type { MasterAgentPlan } from '../../src/lib/agent/orchestrator'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { updateAgentEventCandidate } from '../../src/lib/agent/conversations'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { buildCreativeRulesContext } from '../../src/lib/ai/context-builder'
import type { AIConfig, CreativeRules, WorkspaceScope } from '../../src/lib/types'

prepareLanguageSwitches()

type Restored = Awaited<ReturnType<typeof restoreMasterAgentCandidatesV1>>['candidates'][number]
interface NativeRun {
  locale: LangCode; kind: 'driven' | 'revision' | 'rules'; runId: number; plan: MasterAgentPlan; candidate: Restored
  snapshot: Awaited<ReturnType<typeof readAgentRunV1>>; tables: Record<string, unknown[]>
  fixture: { scope: WorkspaceScope; config: AIConfig; nodeIds: number[]; chapterIds: number[]; planId: number; rulesId: number }
}
const old = JSON.parse(readFileSync('tests/fixtures/i18n/outline-rules-content-legacy-v1.json', 'utf8')) as {
  clock: number; normalized: Array<{ id: string; value: ReturnType<typeof parseCharacterRevisionOutput> }>; adopted: unknown[]; captures: NativeRun[]
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.spyOn(Date, 'now').mockReturnValue(old.clock)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('CONTENT_TESTS_FORBID_REAL_NETWORK') }))
  await db.delete(); await db.open()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
const next = (locale: LangCode) => SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
const modules = { driven: 'plot.character-driven', revision: 'plot.character-revision', rules: 'rules.generate' } as const

it('preserves all independent original Chinese defaults, rejected-patch warnings and authored lookalikes', () => {
  const { snapshot, cases } = outlineRulesContentCasesV1()
  for (const { id, raw } of cases) expect(parseCharacterRevisionOutput(JSON.stringify(raw), snapshot.revision, snapshot.request)).toEqual(old.normalized.find(row => row.id === id)!.value)
})
it.each(SUPPORTED_LOCALES)('%s localizes only missing defaults and system rejection messages while retaining IDs, boundaries and original author text', locale => {
  const { snapshot, cases } = outlineRulesContentCasesV1(), content = captureOutlineRulesContentV1(locale), raw = cases[0].raw, before = JSON.stringify(raw)
  const plan = parseCharacterRevisionOutput(JSON.stringify(raw), snapshot.revision, snapshot.request, locale)!
  expect(plan.affectedWrittenChapters[0].title).toBe(outlineRulesContentTextV1(content, 'chapterDefault', { ordinal: '1001' }))
  expect(plan.conflicts[0]).toMatchObject({ source: content.messages.sourceMissing, title: content.messages.conflictUntitled, reason: 'Original conflict' })
  expect(plan.foreshadowSuggestions[0].title).toBe(plan.affectedWrittenChapters[0].title)
  expect(plan.options.map(option => [option.id, option.intensity, option.patches.map(patch => patch.outlineNodeId)])).toEqual(['light', 'balanced', 'deep'].map(key => [key, key, [snapshot.revision.chapters[1].outlineNodeId]]))
  expect(plan.options.map(option => option.label)).toEqual([content.messages.option_light, content.messages.option_balanced, content.messages.option_deep])
  expect(plan.warnings[0]).toBe(raw.warnings[0]); expect(plan.warnings).toHaveLength(7)
  if (locale !== 'zh-CN') expect(plan.warnings.filter(value => value !== raw.warnings[0]).join('\n')).not.toMatch(/\p{Script=Han}/u)
  const partial = parseCharacterRevisionOutput(JSON.stringify(cases[1].raw), snapshot.revision, snapshot.request, locale)!
  expect(partial.warnings).toContain(outlineRulesContentTextV1(content, 'warningMissingOptions', { count: '1' }))
  const authored = parseCharacterRevisionOutput(JSON.stringify(cases[2].raw), snapshot.revision, snapshot.request, locale)!
  expect(authored.affectedWrittenChapters[0].title).toBe('第1001章'); expect(authored.conflicts[0]).toMatchObject({ source: '未标注来源', title: '未命名冲突' })
  expect(authored.foreshadowSuggestions[0].title).toBe('第1001章'); expect(authored.options[0].label).toBe('轻量融入')
  expect(JSON.stringify(raw)).toBe(before)
})
it.each(SUPPORTED_LOCALES)('%s freezes normalization text before dispatch and does not append current-build memory text to a saved candidate', async locale => {
  const f = await seedOutlineRulesLanguageFixture(), original = OUTLINE_RULES_CONTENT_CATALOGS[locale].warningNoMemory
  const runAI = vi.fn(async () => {
    setLang(next(locale)); OUTLINE_RULES_CONTENT_CATALOGS[locale].warningNoMemory += ' CHANGED AFTER DISPATCH'
    return JSON.stringify(outlineRulesSyntheticOutput('revision', f.nodeIds))
  })
  try {
    const prepared = await prepareCharacterRevisionCopilotV1({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, locale,
      authorRequest: 'Preserve all original facts', request: f.revisionRequest, configOverride: f.config }, { runAI })
    const candidate = await prepared.node.run(prepared.prepared.messages)
    expect(candidate.plan.warnings).toEqual([original]); expect(runAI).toHaveBeenCalledOnce()
    const draft = serializeCharacterRevisionCandidateV1(candidate)
    const reread = parseCharacterRevisionCandidateDraftV1(draft, prepared.snapshot, next(locale))
    expect(reread).toEqual(candidate); expect(serializeCharacterRevisionCandidateV1(reread)).toBe(draft)
    const authored = JSON.parse(draft); authored.plan.warnings = ['AUTHOR 原文']; const authoredDraft = JSON.stringify(authored)
    expect(parseCharacterRevisionCandidateDraftV1(authoredDraft, prepared.snapshot, next(locale)).plan.warnings).toEqual(['AUTHOR 原文'])
  } finally { OUTLINE_RULES_CONTENT_CATALOGS[locale].warningNoMemory = original }
})
it.each(SUPPORTED_LOCALES)('%s blocks a changed host-content resource before a new model call', async locale => {
  const f = await seedOutlineRulesLanguageFixture(), runAI = vi.fn(async () => JSON.stringify(outlineRulesSyntheticOutput('revision', f.nodeIds)))
  const prepared = await prepareCharacterRevisionCopilotV1({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, locale,
    authorRequest: 'Preserve original context', request: f.revisionRequest, configOverride: f.config }, { runAI })
  const original = OUTLINE_RULES_CONTENT_CATALOGS[locale].option_light
  try {
    OUTLINE_RULES_CONTENT_CATALOGS[locale].option_light += ' CHANGED'
    await expect(prepared.node.run(prepared.prepared.messages)).rejects.toThrow(); expect(runAI).not.toHaveBeenCalled()
  } finally { OUTLINE_RULES_CONTENT_CATALOGS[locale].option_light = original }
})
it.each(SUPPORTED_LOCALES)('%s captures the annotation before scope waits, passes exact author bytes to the original registry and never rewrites an existing row on language changes', async locale => {
  const f = await seedOutlineRulesLanguageFixture(), volumes = outlineRulesSyntheticOutput('driven') as Parameters<typeof adoptCharacterDrivenVolumes>[0]['volumes']
  const chapter = volumes[0].chapters[0], summary = '  AUTHOR summary 原文\r\n$& {key} e\u0301  ', progress = '  AUTHOR arc 原文\r\n$& {arc} e\u0301  '
  chapter.summary = summary; chapter.arcProgress = progress
  const before = await db.outlineNodes.toArray(), prose = await db.chapters.toArray(), content = captureOutlineRulesContentV1(locale), resolve = scopes.resolveScopeLike
  const writes = vi.spyOn(adoption, 'adopt')
  let ready!: () => void, release!: () => void
  const held = new Promise<void>(done => { release = done }), started = new Promise<void>(done => { ready = done })
  vi.spyOn(scopes, 'resolveScopeLike').mockImplementation(async (...args) => { ready(); await held; return resolve(...args) })
  const writing = adoptCharacterDrivenVolumes({ projectId: f.scope.projectId, scope: f.scope, volumes, locale }); await started
  setLang(next(locale)); const oldSuffix = OUTLINE_RULES_CONTENT_CATALOGS[locale].arcSuffix
  try {
    OUTLINE_RULES_CONTENT_CATALOGS[locale].arcSuffix += ' CHANGED AFTER CAPTURE'; release()
    const saved = await writing, row = await db.outlineNodes.get(saved.chapterIds[0])
    const submitted = summary + outlineRulesContentTextV1(content, 'arcSuffix', { progress })
    expect(writes.mock.calls.find(([input]) => input.target === 'outlineNodes' && !Array.isArray(input.data) && input.data.type === 'chapter')?.[0].data).toMatchObject({ summary: submitted })
    // The existing registered longtext sanitizer trims the outer string. The
    // localization layer must pass the original inner text to that same writer.
    expect(row?.summary).toBe(submitted.trim())
    expect(row?.workId).toBe(f.scope.workId); expect(row?.title).toBe(chapter.title)
    for (const original of before) expect(await db.outlineNodes.get(original.id!)).toEqual(original)
    expect(await db.chapters.toArray()).toEqual(prose)
    const persisted = await db.outlineNodes.toArray()
    await adoptCharacterDrivenVolumes({ projectId: f.scope.projectId, scope: f.scope, volumes, locale: next(locale) })
    expect(await db.outlineNodes.toArray()).toEqual(persisted)
  } finally { release(); OUTLINE_RULES_CONTENT_CATALOGS[locale].arcSuffix = oldSuffix }
})
it.each(SUPPORTED_LOCALES)('%s retains the exact old outline suffix when no language channel was supplied', async locale => {
  setLang(locale); const f = await seedOutlineRulesLanguageFixture(), volumes = outlineRulesSyntheticOutput('driven') as Parameters<typeof adoptCharacterDrivenVolumes>[0]['volumes']
  await adoptCharacterDrivenVolumes({ projectId: f.scope.projectId, scope: f.scope, volumes })
  const rows = (await db.outlineNodes.toArray()).filter(row => row.id! > f.nodeIds[2]).map(({ id, parentId, type, title, summary, order, workId }) => ({ id, parentId, type, title, summary, order, workId }))
  expect(rows).toEqual(old.adopted)
})
it.each(SUPPORTED_LOCALES)('%s renders a concrete volume failure and preserves its old diagnostic and Error shape', async locale => {
  const f = await seedOutlineRulesLanguageFixture(), volumes = outlineRulesSyntheticOutput('driven') as Parameters<typeof adoptCharacterDrivenVolumes>[0]['volumes'], before = await db.outlineNodes.toArray()
  vi.spyOn(adoption, 'adopt').mockResolvedValue({ written: [], unknown: [], typeErrors: [], fkErrors: [], skipped: [] })
  let failure: unknown
  try { await adoptCharacterDrivenVolumes({ projectId: f.scope.projectId, scope: f.scope, volumes, locale }) } catch (error) { failure = error }
  expect(failure).toBeInstanceOf(OutlineRulesVolumeAdoptionErrorV1)
  expect((failure as Error).message).toBe('无法采纳卷：Harbour return'); expect((failure as Error).name).toBe('Error'); expect(JSON.stringify(failure)).toBe('{}')
  expect(authorSaveFailureText(locale, failure)).toBe(outlineRulesContentTextV1(captureOutlineRulesContentV1(locale), 'errorVolume', { title: 'Harbour return' }))
  expect(await db.outlineNodes.toArray()).toEqual(before)
})
it.each(SUPPORTED_LOCALES)('%s labels all four stored POV codes without changing their values or the old Chinese canonical context', locale => {
  for (const [code, key] of [['first-person', 'pov_first'], ['third-limited', 'pov_third_limited'], ['third-omniscient', 'pov_third_omniscient'], ['multi-pov', 'pov_multi']] as const) {
    const rules = { narrativePOV: code } as CreativeRules, before = JSON.stringify(rules), text = buildCreativeRulesContext(rules, locale)
    if (locale !== 'zh-CN') { expect(text).toContain(outlineRulesGenerationTranslator(locale)(key)); expect(text).not.toContain(code) }
    else if (code === 'first-person' || code === 'multi-pov') expect(text).toContain(code)
    expect(JSON.stringify(rules)).toBe(before)
  }
})
it.each(old.captures)('$locale $kind restores and adopts a previously frozen native run after resource changes without resending or rewriting its candidate', async row => {
  for (const [name, rows] of Object.entries(row.tables)) await db.table(name).bulkAdd(structuredClone(rows))
  usePromptStore.setState({ templates: await db.promptTemplates.toArray(), loaded: true }); useAIConfigStore.setState({ config: row.fixture.config, presets: [], taskRoutes: {} })
  const previousVersion = row.plan.tasks[0].promptExecution!.instructionResourceVersion
  expect(previousVersion).not.toBe(await captureOutlineRulesInstructionVersionV1(modules[row.kind], row.locale))
  setLang(next(row.locale)); const restored = await restoreMasterAgentCandidatesV1({ scope: row.fixture.scope, runId: row.runId })
  expect(restored.candidates).toHaveLength(1); expect(restored.candidates[0].draft).toBe(row.candidate.draft)
  expect(await readAgentRunV1(row.fixture.scope, row.runId)).toEqual(row.snapshot)
  const candidate = restored.candidates[0]
  if (row.kind === 'revision') {
    const snapshot = candidate.payload.baseSnapshot as Parameters<typeof parseCharacterRevisionCandidateDraftV1>[1]
    const parsed = parseCharacterRevisionCandidateDraftV1(candidate.draft, snapshot, next(row.locale))
    expect(parsed.plan.warnings).toEqual(JSON.parse(candidate.draft).plan.warnings)
    const decided = decideCharacterRevisionCandidateV1(parsed, 'balanced', [row.fixture.nodeIds[1]])
    await updateAgentEventCandidate(candidate.event.id!, row.fixture.scope.projectId, serializeCharacterRevisionCandidateV1(decided), row.fixture.scope)
  }
  await commitMasterAgentCandidateAdoptionV1({ scope: row.fixture.scope, worldGroupId: null, runId: row.runId, candidateEventId: candidate.event.id! })
  expect((await db.chapters.get(row.fixture.chapterIds[0]))?.content).toBe('<p>Keeper promised to protect the harbour.</p>')
  if (row.kind === 'driven') expect((await db.characterDrivenPlans.get(row.fixture.planId))?.status).toBe('generated')
  if (row.kind === 'revision') expect((await db.outlineNodes.get(row.fixture.nodeIds[1]))?.title).toBe('A witness at the gate')
  if (row.kind === 'rules') expect((await db.creativeRules.get(row.fixture.rulesId))?.writingStyle).toBe('Use concrete actions and observable consequences, preserving the original facts.')
})
