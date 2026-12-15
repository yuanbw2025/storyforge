import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { installEvalWebLocksFixtureV1 } from '../helpers/eval-web-locks'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIStream, type UseAIStreamReturn } from '../../src/hooks/useAIStream'
import { prepareProseGatewayAssemblyV1 } from '../../src/lib/prose/gateway-context'
import { buildChapterTaskRequestV2 } from '../../src/lib/ai/adapters/chapter-adapter'
import { createAuthorLengthIntentV1, resolveTaskLengthPlanV1 } from '../../src/lib/ai/author-length-intent'
import { captureWorkspaceContentRevisionV1 } from '../../src/lib/authoring/content-revision'
import { buildChapterInformationBoundaryV1, buildInformationBoundaryInstructionV1 } from '../../src/lib/agent/information-boundary'
import { runProseLengthTaskV2, readProseLengthTaskV2, publishProseLengthTaskCandidateV2 } from '../../src/lib/agent/run/prose-length-task-v2'
import { commitProseGenerationAdoptionV1, isProseGenerationCandidateCurrentV1 } from '../../src/lib/agent/run/prose-generation-durable'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { plainTextToHtml, countWords } from '../../src/lib/utils/html'
import * as checkpoints from '../../src/lib/agent/run/checkpoint'
import { captureProseInstructionLanguageV1, restoreProseInstructionsV1 } from '../../src/i18n/prose-authoring'
import { PROSE_AUTHORING_MESSAGES } from '../../src/i18n/prose-authoring-source'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import type { AIConfig } from '../../src/lib/types'

prepareLanguageSwitches(['de', 'fr'])

const config: AIConfig = { provider: 'custom', model: 'prose-native-task', baseUrl: 'https://allocation.invalid/v1', apiKey: 'SYNTHETIC_ONLY', temperature: 0, maxTokens: 12 }
const priorConfig = useAIConfigStore.getState(), priorPrompts = usePromptStore.getState(), oldUrl = location.href
let restoreLocks: () => void
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  restoreLocks = installEvalWebLocksFixtureV1(); await db.delete(); await db.open()
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {} })
  usePromptStore.setState({ templates: [], loaded: true, initializationIssue: null })
  resetModelCapacityForTestsV1(); await seedModelAllocationFixtureV1(config, 128000)
})
afterEach(() => {
  restoreLocks(); vi.restoreAllMocks(); vi.unstubAllGlobals(); useAIConfigStore.setState(priorConfig, true); usePromptStore.setState(priorPrompts, true)
  resetModelCapacityForTestsV1(); db.close(); setLang('zh-CN'); history.replaceState(null, '', oldUrl); vi.unstubAllEnvs()
})
async function fixture(locale: LangCode, operation: 'generate' | 'continue' = 'generate') {
  const instructionLanguage = await captureProseInstructionLanguageV1(locale), resources = await restoreProseInstructionsV1(instructionLanguage)
  const f = await seedCurrentWorkspace('Original author workspace')
  const put = (table: string, data: Record<string, unknown>) => db.table(table).add(stampNewRecord(f.scope, table,
    { projectId: f.scope.projectId, createdAt: 1, updatedAt: 1, ...data }, { owner: 'work' })) as Promise<number>
  const outlineNodeId = await put('outlineNodes', { type: 'chapter', parentId: null, title: 'The crossing', summary: 'Check the list, then stop.', order: 0 })
  const original = operation === 'continue' ? '<p>Original manuscript {literal} e\u0301 🌙</p>' : ''
  const chapterId = await put('chapters', { outlineNodeId, title: 'The crossing', content: original, wordCount: 0, status: 'outline', order: 0, notes: '' })
  await put('detailedOutlines', { outlineNodeId, scenes: [{ sceneId: 's1', title: 'The list', summary: 'Check the list, then stop.', conflict: '', location: 'The crossing', characterIds: [], pace: 'slow', estimatedWords: 100, notes: '' }] })
  const assembled = await prepareProseGatewayAssemblyV1({ locale, projectId: f.scope.projectId, scope: f.scope, chapterId, outlineNodeId, worldGroupId: null,
    operation, authorRequest: 'Check the list, then stop.', taskRequestV2: true, config })
  const contentRevision = await captureWorkspaceContentRevisionV1({ scope: f.scope, worldGroupId: null })
  const informationBoundary = await buildChapterInformationBoundaryV1({ scope: f.scope, chapterId, outlineNodeId, worldGroupId: null, analysisProtocol: 'multilingual-prose-v1' })
  const lengthPlan = resolveTaskLengthPlanV1({ taskKind: 'chapter', operation: operation === 'continue' ? 'continue' : 'create',
    intent: createAuthorLengthIntentV1({ quantifier: 'exact', targetWords: 100, basis: operation === 'continue' ? 'additional-text' : 'final-text', source: 'control' }) })
  const prompt = buildChapterTaskRequestV2({ locale, template: resources.templates[operation === 'continue' ? 1 : 0], operation,
    chapterTitle: 'The crossing', chapterSummary: 'Check the list, then stop.', lengthPlan, gatewayContext: assembled.text,
    userHint: buildInformationBoundaryInstructionV1(informationBoundary, locale), existingContent: operation === 'continue' ? 'Original manuscript {literal} e\u0301 🌙' : '' })
  return { ...f, chapterId, original, task: { chapterId, chapterTitle: 'The crossing', worldGroupId: null, operation, messages: prompt.messages,
    assembled, lengthPlan, contentRevision, informationBoundary, instructionLanguage } }
}
function http(answers: string[]) {
  const posts: Array<{ messages: Array<{ content: string }> }> = []
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method !== 'POST') throw new Error('UNEXPECTED_NATIVE_PROSE_GET')
    if (String(url) !== config.baseUrl + '/chat/completions') throw new Error('UNEXPECTED_NATIVE_PROSE_URL')
    const answer = answers[posts.length]; posts.push(JSON.parse(String(init.body)))
    if (answer === undefined) throw new Error('UNEXPECTED_NATIVE_PROSE_RETRY')
    return new Response('data: ' + JSON.stringify({ choices: [{ delta: { content: answer }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 10, completion_tokens: answer.length, total_tokens: answer.length + 10 } }) + '\n\ndata: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } })
  }))
  return posts
}
async function withHook(body: (read: () => UseAIStreamReturn) => Promise<void>) {
  const reactGlobal: typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean } = globalThis; reactGlobal.IS_REACT_ACT_ENVIRONMENT = true
  let hook!: UseAIStreamReturn
  function Probe() { hook = useAIStream(); return createElement('div', null, hook.output) }
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host)
  try { await act(async () => root.render(createElement(Probe))); await body(() => hook) }
  finally { await act(async () => root.unmount()); host.remove() }
}
const cases = SUPPORTED_LOCALES.flatMap(locale => (['generate', 'continue'] as const).map(operation => ({ locale, operation })))
it.each(cases)('$locale $operation carries the click language through actual V2 stream, publication and author adoption', async ({ locale, operation }) => {
  const f = await fixture(locale, operation), posts = http(['a'.repeat(100)])
  setLang(locale === 'fr' ? 'de' : 'fr')
  await withHook(async read => {
    let saved!: Awaited<ReturnType<typeof runProseLengthTaskV2>>
    await act(async () => { saved = await runProseLengthTaskV2({ scope: f.scope, task: f.task, ai: read() }) })
    expect(saved.disposition, saved.reason).toBe('ready'); expect(posts).toHaveLength(1)
    expect(saved.root.instructionLanguage).toEqual(f.task.instructionLanguage)
    expect(saved.observation?.measuredWords).toBe(100)
    expect((await db.chapters.get(f.chapterId))?.content).toBe(f.original)
    if (locale !== 'zh-CN') {
      expect(JSON.stringify(posts)).not.toMatch(/\p{Script=Han}/u)
      expect(saved.reason).not.toMatch(/\p{Script=Han}/u)
    }
    const published = await publishProseLengthTaskCandidateV2({ scope: f.scope, result: saved })
    expect(published.candidate.instructionLanguage).toEqual(f.task.instructionLanguage)
    expect(await isProseGenerationCandidateCurrentV1(published.candidate)).toBe(true)
    const original = PROSE_AUTHORING_MESSAGES[locale].repairRole
    try {
      PROSE_AUTHORING_MESSAGES[locale].repairRole += ' CHANGED_AFTER_COMPLETION'
      db.close(); await db.open()
      expect(await isProseGenerationCandidateCurrentV1(published.candidate)).toBe(true)
      const content = operation === 'continue' ? 'Original manuscript {literal} e\u0301 🌙\n' + saved.text : saved.text
      const adopted = await commitProseGenerationAdoptionV1({ scope: f.scope, runId: saved.runId, candidate: published.candidate,
        contentHtml: plainTextToHtml(content), wordCount: countWords(content) })
      expect(adopted.snapshot.projection.state).toBe('completed')
      expect((await db.chapters.get(f.chapterId))?.content).toBe(plainTextToHtml(content))
      expect(posts).toHaveLength(1)
    } finally { PROSE_AUTHORING_MESSAGES[locale].repairRole = original }
  })
}, 30000)

it.each(SUPPORTED_LOCALES)('%s keeps the complete short draft and its advisory in the request language without a second call', async locale => {
  const text = 'a'.repeat(40)
  const f = await fixture(locale), posts = http([text])
  setLang(locale === 'fr' ? 'de' : 'fr')
  await withHook(async read => {
    let saved!: Awaited<ReturnType<typeof runProseLengthTaskV2>>
    await act(async () => { saved = await runProseLengthTaskV2({ scope: f.scope, task: f.task, ai: read() }) })
    expect(saved.disposition).toBe('length-advisory')
    expect(saved.text).toBe(text)
    expect(saved.observation).toMatchObject({ status: 'short', measuredWords: 40 })
    expect(saved.root.instructionLanguage).toEqual(f.task.instructionLanguage)
    expect(saved.reason.trim()).not.toBe('')
    if (locale !== 'zh-CN') expect(JSON.stringify([posts, saved.reason])).not.toMatch(/\p{Script=Han}/u)
    const { candidate } = await publishProseLengthTaskCandidateV2({ scope: f.scope, result: saved })
    expect(candidate.taskLengthV2?.disposition).toBe('length-advisory')
    expect((await db.chapters.get(f.chapterId))?.content).toBe(f.original)
    expect(posts).toHaveLength(1)
  })
}, 30000)

it.each(SUPPORTED_LOCALES)('%s localizes the actual paid length correction without changing UTF16 counts or request limits', async locale => {
  const f = await fixture(locale), posts = http(['a'.repeat(40), 'b'.repeat(100)])
  setLang(locale === 'fr' ? 'de' : 'fr')
  await withHook(async read => {
    let saved!: Awaited<ReturnType<typeof runProseLengthTaskV2>>
    await act(async () => { saved = await runProseLengthTaskV2({ scope: f.scope, task: { ...f.task, autoReviseLength: true }, ai: read() }) })
    expect(saved.disposition, saved.reason).toBe('ready'); expect(posts).toHaveLength(2)
    expect(saved.roundRefs).toHaveLength(2); expect(saved.observation?.measuredWords).toBe(100)
    expect(posts[1].messages[posts[1].messages.length - 1].content).toContain('a'.repeat(40))
    if (locale !== 'zh-CN') expect(JSON.stringify(posts)).not.toMatch(/\p{Script=Han}/u)
    expect((await db.chapters.get(f.chapterId))?.content).toBe('')
  })
}, 30000)

async function interrupt(f: Awaited<ReturnType<typeof fixture>>, ai: UseAIStreamReturn) {
  const original = checkpoints.createAgentRunCheckpointV1
  const spy = vi.spyOn(checkpoints, 'createAgentRunCheckpointV1').mockImplementation(async input => {
    const saved = await original(input)
    throw new Error('CONTROLLED_NATIVE_PROSE_STOP:' + saved.checkpoint.id)
  })
  try { await expect(runProseLengthTaskV2({ scope: f.scope, task: f.task, ai })).rejects.toThrow('CONTROLLED_NATIVE_PROSE_STOP') }
  finally { spy.mockRestore() }
  return (await db.agentRuns.toArray())[0].id!
}
it.each(SUPPORTED_LOCALES)('%s cold-recovers the frozen V2 root and templates after a different UI language is selected', async locale => {
  const f = await fixture(locale), posts = http(['a'.repeat(100)])
  await withHook(async read => {
    let runId!: number
    await act(async () => { runId = await interrupt(f, read()) })
    expect(posts).toHaveLength(0)
    db.close(); await db.open(); setLang(locale === 'fr' ? 'de' : 'fr')
    const frozen = await readProseLengthTaskV2(f.scope, runId)
    expect(frozen.root.instructionLanguage).toEqual(f.task.instructionLanguage)
    await act(async () => {
      const saved = await runProseLengthTaskV2({ scope: f.scope, runId, ai: read() })
      expect(saved.disposition, saved.reason).toBe('ready')
    })
    expect(posts).toHaveLength(1)
    if (locale !== 'zh-CN') expect(JSON.stringify(posts)).not.toMatch(/\p{Script=Han}/u)
  })
}, 30000)

it('rejects changed actual resources before a pending V2 run mutates or any HTTP dispatches', async () => {
  const f = await fixture('de'), posts = http(['a'.repeat(100)])
  await withHook(async read => {
    let runId!: number
    await act(async () => { runId = await interrupt(f, read()) })
    const before = await readAgentRunV1(f.scope, runId), original = PROSE_AUTHORING_MESSAGES.de.continueSavedPrefix
    try {
      PROSE_AUTHORING_MESSAGES.de.continueSavedPrefix += ' CHANGED'
      await act(async () => { await expect(runProseLengthTaskV2({ scope: f.scope, runId, ai: read() })).rejects.toMatchObject({ key: 'errorChanged' }) })
      expect(await readAgentRunV1(f.scope, runId)).toEqual(before); expect(posts).toHaveLength(0)
    } finally { PROSE_AUTHORING_MESSAGES.de.continueSavedPrefix = original }
  })
})
