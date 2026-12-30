import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import gold from '../fixtures/i18n/chapter-memory-runtime-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { CHAPTER_MEMORY_CATALOGS, chapterMemoryTextV1 } from '../../src/i18n/chapter-memory-source'
import { captureChapterMemoryInstructionsV1 } from '../../src/lib/ai/chapter-memory/instructions'
import { prepareChapterMemoryRequest } from '../../src/lib/ai/adapters/chapter-memory-adapter'
import { loadChapterPlanSnapshot, isPlanReconciliationCurrent } from '../../src/lib/ai/chapter-memory/plan-reconciliation'
import { runChapterMemoryTask } from '../../src/lib/ai/chapter-memory/run-chapter-memory'
import { buildChapterPostAdoptionRunContractV1, CHAPTER_POST_ADOPTION_STEP_IDS_V1 } from '../../src/lib/agent/run/chapter-post-adoption-durable'
import { prepareChapterPostAdoptionV1, runChapterPostAdoptionV1 } from '../../src/lib/prose/post-adoption-runner'
import { createAgentRunV1, readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { finiteServiceConfigFixtureV1 } from '../helpers/model-capacity-fixture'
import type { ChatMessage, PromptTemplate, WorkspaceScope } from '../../src/lib/types'
import { authorSaveFailureText } from '../../src/i18n/author-save'
import * as failurePolicy from '../../src/lib/agent/run/failure-policy'
import { AGENT_TOOL_SCHEMA_BINDING_HISTORY_V1 } from '../../src/lib/agent/execution-binding'

prepareLanguageSwitches()

const scope = gold.scope as WorkspaceScope, chapterId = gold.chapters[0], nodeId = gold.nodes[0]
const content = gold.cases[0].input.content
const next = (locale: typeof SUPPORTED_LOCALES[number]) => SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
const output = (locale: string) => JSON.stringify({ summary: 'NATIVE_SUMMARY_' + locale, handoff: {
  finalScene: { location: 'The gate', storyTime: '', activeCharacters: ['Keeper'], lastAction: 'She kept the promise.' },
  stateChanges: [], knowledgeChanges: [], commitments: ['Keep the promise'], openLoops: [], immediateNextIntent: '',
  evidenceQuotes: [{ quote: 'She kept the promise.' }],
}, planReconciliation: { completedGoals: [{ text: 'NATIVE_GOAL_' + locale, evidenceQuotes: [{ quote: 'Keeper opened the gate.' }] }], unfinishedGoals: [], deviations: [], newConstraints: [], nextChapterImpacts: [], proposedOutlineSummary: '' } })
function originalStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(originalStrings)
  return value && typeof value === 'object' ? Object.values(value).flatMap(originalStrings) : []
}
function assertNative(messages: ChatMessage[], locale: string) {
  let text = messages.map(row => row.content).join('\n')
  for (const raw of originalStrings([gold.tables.outlineNodes, gold.tables.detailedOutlines]).filter(raw => /\p{Script=Han}/u.test(raw)).sort((a, b) => b.length - a.length)) text = text.split(raw).join('')
  if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('MEMORY_REAL_NETWORK_FORBIDDEN') }))
  await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(gold.tables)) await db.table(name).bulkAdd(structuredClone(rows))
  usePromptStore.setState({ templates: [{ ...structuredClone(gold.template), ...structuredClone(SYSTEM_PROMPT_SEEDS.find(row => row.moduleKey === 'chapter.memory')!) } as PromptTemplate], loaded: true, initializationIssue: null })
})
afterEach(() => { db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
it('preserves all original prepared requests, source checksums and no-language run contracts', async () => {
  expect(await loadChapterPlanSnapshot(scope.projectId, chapterId, scope)).toEqual(gold.plan)
  // Mainline already replaced v24's token quotas before this i18n change.
  // Keep the old fixture intact and compare only that reviewed pair separately.
  const pair = AGENT_TOOL_SCHEMA_BINDING_HISTORY_V1.find(pair => pair.version === 'agent-read-tools-v25-no-token-quotas-v1')!
  expect(pair).toBeDefined()
  for (const binding of gold.contract.executionBindings) expect(AGENT_TOOL_SCHEMA_BINDING_HISTORY_V1).toContainEqual({ version: binding.toolSchemaVersion, hash: binding.toolSchemaHash })
  expect(buildChapterPostAdoptionRunContractV1({ projectId: scope.projectId, worldGroupId: null, chapterId })).toEqual({ ...gold.contract,
    executionBindings: gold.contract.executionBindings.map(binding => ({ ...binding, toolSchemaVersion: pair.version, toolSchemaHash: pair.hash })),
  })
  for (const row of gold.cases) {
    const template = structuredClone(gold.template) as PromptTemplate
    if (row.variant === 'legacy-author-template') Object.assign(template, { scope: 'user', assetId: undefined, systemPrompt: 'AUTHOR_SYSTEM 原文', userPromptTemplate: 'AUTHOR_BODY {{chapterText}}', variables: ['chapterText'] })
    usePromptStore.setState({ templates: [template] })
    const { title, content, currentPlan, nextPlan } = row.input
    expect(await prepareChapterMemoryRequest(title, content, currentPlan, nextPlan)).toEqual(row.prepared)
    expect(await prepareChapterMemoryRequest(title, content, currentPlan, nextPlan, 'zh-CN')).toEqual(row.prepared)
  }
  expect(fetch).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s localizes model-facing plans and requests while keeping the canonical plan checksum and original rows', async locale => {
  const before = await db.outlineNodes.toArray(), instructions = await captureChapterMemoryInstructionsV1(locale)
  const plan = await loadChapterPlanSnapshot(scope.projectId, chapterId, scope, locale)
  expect(plan.planSourceHash).toBe(gold.plan.planSourceHash)
  const request = await prepareChapterMemoryRequest('Original chapter 0', content, plan.currentPlan, plan.nextChapterPlan, instructions)
  expect(request.sourceTextHash).toBe(gold.cases[0].prepared.sourceTextHash); assertNative(request.messages, locale)
  expect(request.messages[1].content).toContain('Keeper opened the gate.\nShe kept the promise.')
  for (const raw of ['AUTHOR_HOOK 原文', 'AUTHOR_END 原文', 'AUTHOR_LOCATION 原文', 'Original plan 原文 $&']) expect(request.messages[1].content).toContain(raw)
  setLang(next(locale)); expect(await loadChapterPlanSnapshot(scope.projectId, chapterId, scope)).toEqual(gold.plan)
  expect(await db.outlineNodes.toArray()).toEqual(before); expect(fetch).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s translates legacy-template compatibility additions without changing the author template or original input', async locale => {
  const template = { ...structuredClone(gold.template), scope: 'user', assetId: undefined, systemPrompt: 'AUTHOR_SYSTEM', userPromptTemplate: 'AUTHOR_BODY {{chapterText}}', variables: ['chapterText'] } as PromptTemplate
  usePromptStore.setState({ templates: [template] })
  const plan = await loadChapterPlanSnapshot(scope.projectId, chapterId, scope, locale), before = structuredClone(template)
  const request = await prepareChapterMemoryRequest('Original title', content, plan.currentPlan, plan.nextChapterPlan, locale)
  expect(request.messages[0].content).toBe('AUTHOR_SYSTEM'); expect(request.messages[1].content).toContain(chapterMemoryTextV1(locale, 'compatHeader'))
  expect(request.messages[1].content).toContain('planReconciliation'); expect(request.messages[1].content).toContain('evidenceQuotes')
  assertNative(request.messages, locale); expect(template).toEqual(before)
})
it.each(SUPPORTED_LOCALES)('%s keeps captured requests and current reconciliation through UI language changes and uses the real dispatch guard', async locale => {
  const before = await db.outlineNodes.toArray(), call = vi.fn(async (messages: ChatMessage[], guard?: () => Promise<void>) => {
    setLang(next(locale)); await guard!(); assertNative(messages, locale); return output(locale)
  })
  const result = await runChapterMemoryTask({ projectId: scope.projectId, chapterId, chapterTitle: 'Original chapter 0', chapterContent: content, instructionLocale: locale, call })
  expect(result.status).toBe('written'); expect(call).toHaveBeenCalledOnce()
  const chapter = (await db.chapters.get(chapterId))!
  expect(chapter.content).toBe(content); expect(chapter.summary).toBe('NATIVE_SUMMARY_' + locale)
  expect(chapter.continuityHandoff?.evidenceQuotes[0].quote).toBe('She kept the promise.')
  expect(chapter.planReconciliation?.planSourceHash).toBe(gold.plan.planSourceHash)
  expect(await isPlanReconciliationCurrent(scope.projectId, chapter, scope)).toBe(true)
  expect(await db.outlineNodes.toArray()).toEqual(before); expect(fetch).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s preserves body CAS and drops only obsolete reconciliation when an author edits while memory is running', async locale => {
  const result = await runChapterMemoryTask({ projectId: scope.projectId, chapterId, chapterTitle: 'Original chapter 0', chapterContent: content, instructionLocale: locale,
    call: async () => { await db.outlineNodes.update(nodeId, { summary: 'NEW_AUTHOR_PLAN' }); return output(locale) } })
  expect(result.status).toBe('written'); expect((await db.chapters.get(chapterId))?.summary).toBe('NATIVE_SUMMARY_' + locale)
  expect((await db.chapters.get(chapterId))?.planReconciliation).toBeUndefined()
  const second = await runChapterMemoryTask({ projectId: scope.projectId, chapterId, chapterTitle: 'Original chapter 0', chapterContent: content, instructionLocale: locale,
    call: async () => { await db.chapters.update(chapterId, { content: 'NEW_AUTHOR_PROSE' }); return output('stale') } })
  expect(second.status).toBe('stale'); expect((await db.chapters.get(chapterId))?.content).toBe('NEW_AUTHOR_PROSE')
  expect((await db.chapters.get(chapterId))?.summary).toBe('NATIVE_SUMMARY_' + locale)
})
it.each(SUPPORTED_LOCALES)('%s rejects changed resources at the provider boundary and preserves the original error diagnostic', async locale => {
  const catalog = CHAPTER_MEMORY_CATALOGS[locale], original = catalog.compatRule
  const response = vi.fn(async () => output(locale))
  let failure: unknown
  try {
    await runChapterMemoryTask({ projectId: scope.projectId, chapterId, chapterTitle: 'Original chapter 0', chapterContent: content, instructionLocale: locale,
      call: async (_messages, guard) => { catalog.compatRule += ' CHANGED'; await guard!(); return response() } })
  } catch (error) { failure = error }
  finally { catalog.compatRule = original }
  expect(failure).toBeInstanceOf(Error); expect(response).not.toHaveBeenCalled()
  expect(authorSaveFailureText(locale, failure)).toBe(chapterMemoryTextV1(locale, 'changed'))
  expect((await db.chapters.get(chapterId))?.summary).toBeUndefined()
})
it.each(SUPPORTED_LOCALES)('%s rejects an obsolete frozen binding before a call and cancels without writing derived memory', async locale => {
  const captured = await captureChapterMemoryInstructionsV1(locale), catalog = CHAPTER_MEMORY_CATALOGS[locale], original = catalog.compatRule
  const call = vi.fn(async () => output(locale))
  try {
    catalog.compatRule += ' NEW_RESOURCE_VERSION'
    await expect(runChapterMemoryTask({ projectId: scope.projectId, chapterId, chapterTitle: 'Original chapter 0', chapterContent: content,
      instructionLocale: locale, expectedPromptExecution: captured.binding, call })).rejects.toBeInstanceOf(Error)
    expect(call).not.toHaveBeenCalled()
  } finally { catalog.compatRule = original }
  const controller = new AbortController()
  await expect(runChapterMemoryTask({ projectId: scope.projectId, chapterId, chapterTitle: 'Original chapter 0', chapterContent: content,
    instructionLocale: locale, signal: controller.signal, call: async () => { controller.abort(); return output(locale) } })).rejects.toMatchObject({ name: 'AbortError', message: chapterMemoryTextV1(locale, 'cancelled') })
  expect((await db.chapters.get(chapterId))?.summary).toBeUndefined()
  expect((await db.chapters.get(chapterId))?.content).toBe(content)
})
it.each(SUPPORTED_LOCALES)('%s rejects an invalid native binding in the current display language before any model call', async locale => {
  const config = await finiteServiceConfigFixtureV1(128_000, 1024), captured = await captureChapterMemoryInstructionsV1(locale)
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {} })
  const snapshot = await createAgentRunV1({ scope, worldGroupId: null, contract: buildChapterPostAdoptionRunContractV1({
    projectId: scope.projectId, worldGroupId: null, chapterId,
    memoryInstructions: { locale, binding: { ...captured.binding, moduleKey: 'wrong-module' } },
  }) })
  setLang(next(locale))
  await expect(runChapterPostAdoptionV1({ project: (await db.projects.get(scope.projectId))!, aiConfig: config,
    task: { chapterId, chapterTitle: 'Original chapter 0', chapterContent: content, chapterPlainText: '', resumeRunId: snapshot.run.id },
  })).rejects.toThrow(chapterMemoryTextV1(next(locale), 'changed'))
  expect(fetch).not.toHaveBeenCalled(); expect((await db.chapters.get(chapterId))?.summary).toBeUndefined()
})
const transports = SUPPORTED_LOCALES.flatMap(locale => [false, true].map(rejection => ({ locale, rejection })))
it.each(transports)('$locale providerRejection=$rejection freezes real post-adoption memory execution without hidden calls', async ({ locale, rejection }) => {
  // The display fixture exercises the plan formatter with a minimal scene.
  // This full request supplies the fields required by the current Context reader.
  const detail = (await db.detailedOutlines.toArray())[0]
  await db.detailedOutlines.update(detail.id!, { scenes: detail.scenes.map(scene => ({ ...scene, characterIds: [], notes: '' })) })
  const config = await finiteServiceConfigFixtureV1(128_000, 1024)
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {} })
  await db.works.update(scope.workId, { postAdoptionPolicy: 'auto-with-budget', postAdoptionTaskTypes: ['memory'],
    postAdoptionBudget: { maxModelCalls: 2, maxInputTokens: 120_000, maxOutputTokens: 16_000, maxCostUsd: 100, allowUnknownCost: true } })
  const task = { instructionLocale: locale, chapterId, chapterTitle: 'Original chapter 0', chapterContent: content, chapterPlainText: 'Keeper opened the gate.\nShe kept the promise.' }
  const project = (await db.projects.get(scope.projectId))!, prepared = await prepareChapterPostAdoptionV1({ project, aiConfig: config, task })
  expect(prepared.snapshot).not.toBeNull()
  const binding = prepared.snapshot!.contract.executionBindings!.find(row => row.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory)!
  expect(binding).toMatchObject({ instructionLocale: locale, promptExecution: { moduleKey: 'chapter.memory' } })
  const requests: ChatMessage[][] = [], transport = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    expect(String(url)).toMatch(/^https:\/\/allocation\.invalid\/v1\//); expect(init?.method).toBe('POST')
    const body = JSON.parse(String(init?.body)); expect(body.response_format).toEqual({ type: 'json_object' })
    requests.push(body.messages); assertNative(body.messages, locale)
    if (rejection) return Response.json({ error: { message: 'SYNTHETIC_DENIED' } }, { status: 403 })
    return Response.json({ choices: [{ message: { content: output(locale) }, finish_reason: 'stop' }], usage: { prompt_tokens: 900, completion_tokens: 100, total_tokens: 1000 } })
  })
  vi.stubGlobal('fetch', transport); setLang(next(locale))
  const errors: string[] = [], input = { project, aiConfig: config, task: { ...task, resumeRunId: prepared.snapshot!.run.id }, callbacks: { onError: (value: string) => errors.push(value) } }
  const failures: string[] = [], classify = failurePolicy.classifyAgentRunFailureV1
  vi.spyOn(failurePolicy, 'classifyAgentRunFailureV1').mockImplementation(async error => { failures.push(error instanceof Error ? error.stack ?? error.message : String(error)); return classify(error) })
  await runChapterPostAdoptionV1(input)
  const transportResults = await Promise.allSettled(transport.mock.results.map(result => result.value))
  if (rejection) {
    expect(errors).toEqual([chapterMemoryTextV1(next(locale), 'failed')]); expect(transport).toHaveBeenCalledOnce()
    const failed = await readAgentRunV1(scope, prepared.snapshot!.run.id)
    expect(failed.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory]).toMatchObject({ status: 'failed', attempt: 1 })
    expect((await db.chapters.get(chapterId))?.summary).toBeUndefined()
    expect((await db.chapters.get(chapterId))?.content).toBe(content)
    return
  }
  expect(errors, JSON.stringify({ transportResults: transportResults.map(result => result.status === 'rejected' ? String(result.reason) : result.status), failures })).toEqual([])
  expect(transport).toHaveBeenCalledOnce()
  const stored = await readAgentRunV1(scope, prepared.snapshot!.run.id)
  expect(stored.contract.executionBindings).toEqual(prepared.snapshot!.contract.executionBindings)
  expect(stored.projection.state).toBe('completed')
  await runChapterPostAdoptionV1(input)
  expect(await readAgentRunV1(scope, stored.run.id)).toEqual(stored); expect(transport).toHaveBeenCalledOnce()
  expect(requests).toHaveLength(1); expect((await db.chapters.get(chapterId))?.content).toBe(content)
})
