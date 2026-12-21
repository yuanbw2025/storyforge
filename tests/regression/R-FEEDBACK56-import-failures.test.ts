import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import { getModelCapacityV1, resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { readPendingDocumentImportV1, runSession, registerChunkTexts, clearChunkTexts, retryFailedChunks } from '../../src/lib/import/pipeline'
import { confirmDocumentImportChunkV1 } from '../../src/lib/import/document-parse-adoption'
import { hashImportChunkTextV1, useImportSessionStore } from '../../src/stores/import-session'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { usePromptStore } from '../../src/stores/prompt'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'

const completion = (content: string | null, finish = 'stop') => new Response(JSON.stringify({
  choices: [{ message: { content, reasoning_content: 'private-reasoning' }, finish_reason: finish }],
  usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
}), { status: 200 })
let sessionId: number
let projectId: number

beforeEach(async () => {
  resetModelCapacityForTestsV1()
  await db.delete(); await db.open()
  usePromptStore.setState({ loaded: false, templates: [] })
  await usePromptStore.getState().init()
  useAIConfigStore.setState({ config: {
    provider: 'deepseek', model: 'deepseek-v4-flash', baseUrl: 'https://api.deepseek.com/v1',
    apiKey: 'test-only-key', maxTokens: 4096, temperature: 0.7,
  }, taskRoutes: {} })
  const workspace = await createWorkspace({ name: '解析测试', genres: [], description: '', status: 'drafting', targetWordCount: 10000 }, { kind: 'novel', novelProfile: 'long' })
  projectId = workspace.project.id!
  const source = ['海港有一座灯塔。', '灯塔照亮归航的人。']
  const hashes = await Promise.all(source.map(hashImportChunkTextV1))
  sessionId = await useImportSessionStore.getState().create({
    projectId, filename: 'private-novel.txt', fileHash: 'test-hash', totalChars: 20,
    totalChunks: 2, chunkSize: 10, chunks: [0, 1].map(index => ({
      index, startChar: index * 10, endChar: (index + 1) * 10, charCount: 10,
      status: 'pending', attempts: 0, sourceTextHash: hashes[index],
    })), merged: {}, rollingContext: '', importTarget: 'project', status: 'pending',
  })
  registerChunkTexts(sessionId, source.map((text, index) => ({ index, text })))
})
afterEach(() => { clearChunkTexts(sessionId); vi.unstubAllGlobals(); vi.restoreAllMocks(); resetModelCapacityForTestsV1(); db.close() })

describe('Feedback #56: bounded, diagnosable import failures', () => {
  it('does not dispatch a default prompt when library initialization failed and retains the unsent source', async () => {
    const original = usePromptStore.getState().getActive('import.parse-chunk')
    const { id: _id, ...duplicate } = original
    await db.promptTemplates.add(duplicate)
    usePromptStore.setState({ loaded: false, templates: [] })
    await expect(usePromptStore.getState().init()).rejects.toThrow()
    const before = await useImportSessionStore.getState().load(sessionId)
    const fetch = vi.fn(async () => completion('{"worldview":{}}'))
    vi.stubGlobal('fetch', fetch)
    await runSession({ projectId, sessionId })
    expect(fetch).not.toHaveBeenCalled()
    const after = await useImportSessionStore.getState().load(sessionId)
    expect(after?.chunks.map(chunk => chunk.sourceTextHash)).toEqual(before?.chunks.map(chunk => chunk.sourceTextHash))
    expect(after?.chunks.every(chunk => !chunk.durableParse)).toBe(true)
    expect(after?.merged).toEqual(before?.merged)
  })
  const officialAt = Date.parse('2026-11-19T00:00:00Z')
  const problems = ['non-json', 'empty', 'truncated', '401', '429', 'network']
  it.each(problems.flatMap(problem => [
    { problem, source: 'official' }, { problem, source: 'policy' },
  ]))('stops $problem with $source capacity after one request and leaves remaining chunks untouched', async ({ problem, source }) => {
    const record = getModelCapacityV1(useAIConfigStore.getState().config, officialAt)
    expect(record.confidence).toBe('official')
    vi.spyOn(Date, 'now').mockReturnValue(source === 'official' ? officialAt : record.expiresAt)
    const fetch = vi.fn().mockImplementation(async () => {
      if (problem === 'network') throw new TypeError('Failed to fetch')
      if (problem === '401' || problem === '429') return new Response('service rejected request', { status: Number(problem) })
      return completion(problem === 'empty' ? null : problem === 'truncated' ? '{"worldview":{"summary":"private-answer"}}' : 'private-answer', problem === 'truncated' ? 'length' : 'stop')
    })
    vi.stubGlobal('fetch', fetch)
    await runSession({ projectId, sessionId })
    expect(fetch).toHaveBeenCalledTimes(1)
    const session = await useImportSessionStore.getState().load(sessionId)
    expect(session?.chunks[0].durableParse?.runId).toEqual(expect.any(Number))
    expect(session?.chunks[1]).toMatchObject({ status: 'pending', attempts: 0 })
    expect(session?.chunks[1].durableParse).toBeUndefined()
    const evidence = await readPendingDocumentImportV1({ projectId, sessionId })
    expect(evidence?.candidate).toBeNull()
    if (problem === 'non-json' || problem === 'truncated') {
      expect(evidence?.raw).toContain('private-answer')
      expect(evidence?.observation).toMatchObject({ usage: { totalTokens: 30 } })
    }
    await retryFailedChunks({ projectId, sessionId })
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(await useImportSessionStore.getState().listLogs(sessionId))).not.toMatch(/private-answer|private-reasoning/)
    expect(await db.characters.where('projectId').equals(projectId).count()).toBe(0)
    expect(await db.outlineNodes.where('projectId').equals(projectId).count()).toBe(0)
    const body = JSON.parse(fetch.mock.calls[0][1].body)
    const capacity = getModelCapacityV1(useAIConfigStore.getState().config)
    expect(capacity.outputLimit).toBeGreaterThan(0)
    expect(capacity.outputLimitSource).toBe(source)
    // prepareDocumentParseRequestConfigV1 reserves input from service metadata but leaves output provider-managed.
    expect(body).toMatchObject({ response_format: { type: 'json_object' }, thinking: { type: 'disabled' } })
    expect(body).not.toHaveProperty('max_tokens')
    expect(useAIConfigStore.getState().config.maxTokens).toBe(4096)
  })

  it('keeps custom import JSON mode without DeepSeek thinking options', async () => {
    useAIConfigStore.setState({ config: { ...useAIConfigStore.getState().config, provider: 'custom',
      model: 'custom-import-model', baseUrl: 'https://custom-import.example.invalid/v1' } })
    const fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe('https://custom-import.example.invalid/v1/chat/completions')
      expect(init?.method).toBe('POST')
      const body = JSON.parse(String(init?.body))
      expect(body).toMatchObject({ model: 'custom-import-model', stream: false })
      expect(body).not.toHaveProperty('max_tokens')
      return completion('{"worldview":{}}')
    })
    vi.stubGlobal('fetch', fetch)
    await seedModelAllocationFixtureV1(useAIConfigStore.getState().config, 32768)
    await runSession({ projectId, sessionId })
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).not.toHaveProperty('thinking')
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toMatchObject({ response_format: { type: 'json_object' } })
    // A thrown mock assertion is itself a transport failure: require the real
    // retained candidate so this successful JSON-mode case cannot pass on one.
    expect(await readPendingDocumentImportV1({ projectId, sessionId })).toMatchObject({ candidate: expect.any(Object) })
    expect(await db.outlineNodes.where('projectId').equals(projectId).count()).toBe(0)
  })

  it('keeps confirmed chunks when the next attempt fails and never resends the charged block', async () => {
    const fetch = vi.fn()
      .mockImplementationOnce(async () => completion('{"outline":[{"type":"volume","title":"第一卷","children":[{"type":"chapter","title":"灯塔"}]}]}'))
      .mockImplementationOnce(async () => completion('not json'))
      .mockImplementation(async () => completion('{"worldview":{}}'))
    vi.stubGlobal('fetch', fetch)
    await runSession({ projectId, sessionId })
    const first = (await readPendingDocumentImportV1({ projectId, sessionId }))!.candidate!
    await confirmDocumentImportChunkV1({ projectId, sessionId, chunkIndex: first.chunkIndex, candidateHash: first.candidateHash })
    await runSession({ projectId, sessionId })
    expect(fetch).toHaveBeenCalledTimes(2)
    const nodes = await db.outlineNodes.where('projectId').equals(projectId).toArray()
    expect(nodes.map(node => node.title)).toContain('灯塔')
    await retryFailedChunks({ projectId, sessionId })
    expect(fetch).toHaveBeenCalledTimes(2)
    expect((await useImportSessionStore.getState().load(sessionId))?.chunks[0].status).toBe('done')
    expect(await db.outlineNodes.where('projectId').equals(projectId).toArray()).toEqual(nodes)
  })

  it('retains the definite 503 HTTP status and stops after one request', async () => {
    const fetch = vi.fn().mockImplementation(async () => new Response('busy', { status: 503 }))
    vi.stubGlobal('fetch', fetch)
    // One block isolates the visible HTTP rejection from later chunks.
    const store = useImportSessionStore.getState()
    await store.deleteSession(sessionId)
    clearChunkTexts(sessionId)
    const text = '海港有一座灯塔。'
    sessionId = await store.create({ projectId, filename: 'one-block.txt', fileHash: 'test-hash', totalChars: text.length,
      totalChunks: 1, chunkSize: 1000, chunks: [{ index: 0, startChar: 0, endChar: text.length, charCount: text.length,
        status: 'pending', attempts: 0, sourceTextHash: await hashImportChunkTextV1(text) }],
      merged: {}, rollingContext: '', importTarget: 'project', status: 'pending' })
    registerChunkTexts(sessionId, [{ index: 0, text }])
    await runSession({ projectId, sessionId })
    await retryFailedChunks({ projectId, sessionId })
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(await readPendingDocumentImportV1({ projectId, sessionId })).toMatchObject({ state: 'failed', candidate: null,
      observation: { requestLifecycle: { phase: 'response-observed', responseStatus: 503 } } })
  }, 10000)
})
