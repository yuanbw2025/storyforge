import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/chapter-memory-runtime-legacy-v1.json'
import { changeLanguage } from '../../src/i18n'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import { installProjectCopyReader } from '../../src/i18n/project-copy-value'
import { proseAuthoringTranslatorV1 } from '../../src/i18n/prose-authoring-source'
import { prepareChapterPostAdoptionV1, runChapterPostAdoptionV1 } from '../../src/lib/prose/post-adoption-runner'
import { CHAPTER_POST_ADOPTION_STEP_IDS_V1 } from '../../src/lib/agent/run/chapter-post-adoption-durable'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { db } from '../../src/lib/db/schema'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { useCharacterStore } from '../../src/stores/character'
import { finiteServiceConfigFixtureV1 } from '../helpers/model-capacity-fixture'
import type { ChatMessage, WorkspaceScope } from '../../src/lib/types'

const scope = gold.scope as WorkspaceScope, chapterId = gold.chapters[0], initialConfig = useAIConfigStore.getState(), oldUrl = location.href
const output = JSON.stringify({ stateDiffs: [], facts: [], inventoryEvents: [], storyEvents: [], relations: [], foreshadowUpdates: [], storyline: { progress: [], crossings: [], newArcs: [] } })
beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('REAL_MODEL_FORBIDDEN') }))
  installProjectCopyReader(projectCopyTranslator); await changeLanguage('en'); await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(gold.tables)) await db.table(name).bulkAdd(structuredClone(rows))
  const detail = (await db.detailedOutlines.toArray())[0]
  await db.detailedOutlines.update(detail.id!, { scenes: detail.scenes.map(scene => ({ ...scene, characterIds: [], notes: '' })) })
  await db.works.update(scope.workId, { postAdoptionPolicy: 'auto-with-budget', postAdoptionTaskTypes: ['organization'], postAdoptionBudget: { maxModelCalls: 1, maxInputTokens: 120_000, maxOutputTokens: 16_000, maxCostUsd: 100, allowUnknownCost: true } })
  useCharacterStore.setState({ characters: [], loading: false, loadedScope: null, loadError: null })
  await useCharacterStore.getState().addCharacter({ projectId: scope.projectId, name: 'Keeper 作者', roleWeight: 'main', orderAxis: 'lawful', moralAxis: 'good', shortDescription: 'Author description 原文', appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '[]', arc: '' })
})
afterEach(async () => { installProjectCopyReader(projectCopyTranslator); db.close(); useAIConfigStore.setState(initialConfig, true); await changeLanguage('zh-CN'); vi.restoreAllMocks(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl) })
async function prepared() {
  const config = await finiteServiceConfigFixtureV1(128_000, 16_000)
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {} })
  const project = (await db.projects.get(scope.projectId))!, chapter = (await db.chapters.get(chapterId))!
  const task = { instructionLocale: 'en' as const, chapterId, chapterTitle: chapter.title, chapterContent: chapter.content, chapterPlainText: 'Keeper opened the gate.\nShe kept the promise.' }
  const prepared = await prepareChapterPostAdoptionV1({ project, aiConfig: config, task }); expect(prepared.snapshot).not.toBeNull()
  const snapshot = prepared.snapshot!, tables = [...new Set([...Object.keys(gold.tables), ...snapshot.contract.permissions.writeTargets.map(target => target.table), 'characters'])]
  const authorSnapshot = () => Promise.all(tables.map(async table => [table, await db.table(table).toArray()]))
  return { project, config, task, snapshot, authorSnapshot }
}

it('resumes the captured English organization through the actual formal transport after a French switch and writes only a candidate', async () => {
  const f = await prepared(), before = await f.authorSnapshot(), errors: string[] = [], requests: ChatMessage[][] = []
  const binding = f.snapshot.contract.executionBindings!.find(binding => binding.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization)!
  expect(binding).toMatchObject({ instructionLocale: 'en', promptExecution: { moduleKey: 'chapter.organization.compiled-v1' } })
  const transport = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    expect(String(url)).toMatch(/^https:\/\/allocation\.invalid\/v1\//); expect(init?.method).toBe('POST')
    const body = JSON.parse(String(init?.body)); expect(body.response_format).toBeUndefined(); requests.push(body.messages)
    return Response.json({ choices: [{ message: { content: output }, finish_reason: 'stop' }], usage: { prompt_tokens: 900, completion_tokens: 100, total_tokens: 1000 } })
  })
  vi.stubGlobal('fetch', transport); await changeLanguage('fr')
  await runChapterPostAdoptionV1({ project: f.project, aiConfig: f.config, task: { ...f.task, resumeRunId: f.snapshot.run.id }, callbacks: { onError: message => errors.push(message) } })
  expect(errors).toEqual([]); expect(transport).toHaveBeenCalledOnce(); expect(requests).toHaveLength(1)
  expect(requests[0][0].content.split('Keeper 作者').join('')).not.toMatch(/\p{Script=Han}/u); expect(requests[0][0].content).toContain('Keeper 作者')
  expect(requests[0][0].content).toContain('stateDiffs'); expect(requests[0][1].content).toContain(f.task.chapterTitle)
  const saved = await readAgentRunV1(scope, f.snapshot.run.id)
  expect(saved.contract.executionBindings).toEqual(f.snapshot.contract.executionBindings)
  expect(saved.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]).toMatchObject({ status: 'awaiting_confirmation', attempt: 1 })
  expect(await f.authorSnapshot()).toEqual(before)
})

it('rejects a changed native resource before any formal model request and records a non-retryable stale failure', async () => {
  const f = await prepared(), before = await f.authorSnapshot(), errors: string[] = [], transport = vi.fn(() => { throw Error('RESOURCE_DRIFT_MUST_NOT_DISPATCH') })
  await changeLanguage('fr'); vi.stubGlobal('fetch', transport)
  installProjectCopyReader(locale => { const original = projectCopyTranslator(locale); return { text: (key, params) => (locale === 'en' && key === '/source_8357460e4164b33bae2c717a' ? 'CHANGED RESOURCE ' : '') + original.text(key, params) } })
  await runChapterPostAdoptionV1({ project: f.project, aiConfig: f.config, task: { ...f.task, resumeRunId: f.snapshot.run.id }, callbacks: { onError: message => errors.push(message) } })
  expect(transport).not.toHaveBeenCalled(); expect(errors).toEqual([proseAuthoringTranslatorV1('fr')('errorChanged')])
  const saved = await readAgentRunV1(scope, f.snapshot.run.id)
  expect(saved.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]).toMatchObject({ status: 'failed', failureCode: 'stale_input', attempt: 1 })
  expect(saved.contract.executionBindings).toEqual(f.snapshot.contract.executionBindings); expect(await f.authorSnapshot()).toEqual(before)
})
