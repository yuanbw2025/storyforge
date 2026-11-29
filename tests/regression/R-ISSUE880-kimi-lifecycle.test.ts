import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AIConfig } from '../../src/lib/types/ai'

const official = 'https://api.moonshot.cn/v1'
const legacyModels = ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k', 'moonshot-v1-auto',
  'moonshot-v1-8k-vision-preview', 'moonshot-v1-32k-vision-preview', 'moonshot-v1-128k-vision-preview']
const constraint = { version: 'explicit-author-consumption-v2' as const, sourceEvidenceHash: 'a'.repeat(64),
  maxModelCalls: null, maxInputTokens: null, maxOutputTokens: 123, maxCostUsd: null }
const input = [{ role: 'user' as const, content: '完整原文😀尾部' }]
const config = (baseUrl = official, model = 'kimi-k3'): AIConfig => ({ provider: 'kimi', model, baseUrl,
  apiKey: 'synthetic-only-never-real', temperature: .3, maxTokens: 0 })
async function store() { vi.resetModules(); return (await import('../../src/stores/ai-config')).useAIConfigStore }
afterEach(() => { localStorage.clear(); sessionStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.resetModules() })

describe('issue880 · Kimi default and exact official lifecycle', () => {
  it('new Kimi selects an available model on the original origin and can complete a synthetic request', async () => {
    const s = await store(); s.getState().switchProvider('kimi'); s.getState().setConfig({ apiKey: 'synthetic-only-never-real' })
    const fetch = vi.fn(async (_url: unknown, init: RequestInit) => {
      const body = JSON.parse(String(init.body))
      return body.model.startsWith('moonshot-v1')
        ? new Response('{}', { status: 404 })
        : new Response(JSON.stringify({ choices: [{ message: { content: '合成原答' }, finish_reason: 'stop' }] }))
    }); vi.stubGlobal('fetch', fetch)
    const { chat } = await import('../../src/lib/ai/client')
    await expect(chat(input, s.getState().config)).resolves.toBe('合成原答'); expect(fetch).toHaveBeenCalledTimes(1)
    expect(s.getState().config).toMatchObject({ provider: 'kimi', model: 'kimi-k3', baseUrl: official })
  })

  it.each(legacyModels)('retired exact model %s is identified only on official/direct and registered proxy', async model => {
    const { getModelRetirement } = await import('../../src/lib/ai/provider-model-lifecycle')
    for (const base of [official, '/kimi-proxy/v1', '/storyforge/kimi-proxy/v1']) {
      expect(getModelRetirement(config(base, model))).toMatchObject({ provider: 'kimi', model, retiredOn: '2026-08',
        sourceUrl: 'https://platform.kimi.com/docs/changelog' })
    }
    expect(getModelRetirement(config('https://private.invalid/v1', model))).toBeUndefined()
    expect(getModelRetirement({ ...config(official, model), provider: 'custom' })).toBeUndefined()
    expect(getModelRetirement({ ...config(official, model), provider: 'opencode' })).toBeUndefined()
  })

  it('preserves old configured model/origin and named presets across reload/application without migration', async () => {
    const s = await store(); const old = config(official, 'moonshot-v1-8k'); s.getState().setConfig(old)
    const preset = s.getState().saveAsPreset('isolated-old-kimi'); const raw = localStorage.getItem('storyforge-ai-config')
    const again = await store(); expect(again.getState().config).toMatchObject(old); expect(localStorage.getItem('storyforge-ai-config')).toBe(raw)
    again.getState().applyPreset(preset); expect(again.getState().config).toMatchObject(old)
  })

  it.each([official, '/kimi-proxy/v1', '/storyforge/kimi-proxy/v1'])('official K3 parameters and V2 wire budget agree on %s', async base => {
    const s = await store(); const c = config(base); s.setState({ config: c, presets: [], taskRoutes: {} })
    const { createAIRequestAssessorV2, freezeAIRequestAssessmentContextV2, resolveRequestConfig, describeResolvedAIRequestSettingsV1 } = await import('../../src/lib/ai/client')
    const resolution = resolveRequestConfig(c); const context = await freezeAIRequestAssessmentContextV2(resolution)
    const assessed = createAIRequestAssessorV2(context).assess(input, {}, constraint, true)
    const body = JSON.parse(assessed.wire)
    expect(body).toMatchObject({ model: 'kimi-k3', messages: input, max_completion_tokens: 123, stream: true })
    expect(body).not.toHaveProperty('max_tokens'); expect(body).not.toHaveProperty('temperature')
    expect(assessed.wireOutputTokens).toBe(123); expect(assessed.wireOutputBasis).toBe('explicit-author-constraint')
    expect(assessed.sentParameters.max_completion_tokens).toBe(123)
    const unlimited = createAIRequestAssessorV2(context).assess(input, {})
    expect(JSON.parse(unlimited.wire)).not.toHaveProperty('max_completion_tokens'); expect(unlimited.wireOutputTokens).toBeNull()
    const receipt = describeResolvedAIRequestSettingsV1(resolution, true)
    expect(receipt.requested.temperature).toBe(.3); expect(receipt.parameters).not.toHaveProperty('temperature')
    expect(s.getState().config).toEqual(c)
  })

  it.each([['https://private.invalid/v1', 'kimi-k3'], ['https://api.moonshot.cn.invalid/v1', 'kimi-k3'],
    [official, 'author-other-model']])('private/other models retain their own wire contract: %s %s', async (base, model) => {
    const s = await store(); const c = config(base, model); s.setState({ config: c, presets: [], taskRoutes: {} })
    const { createAIRequestAssessorV2, freezeAIRequestAssessmentContextV2, resolveRequestConfig } = await import('../../src/lib/ai/client')
    const context = await freezeAIRequestAssessmentContextV2(resolveRequestConfig(c))
    const checked = createAIRequestAssessorV2(context).assess(input, {}, constraint)
    const body = JSON.parse(checked.wire); expect(body).toMatchObject({ temperature: .3, max_tokens: 123 })
    expect(body).not.toHaveProperty('max_completion_tokens'); expect(checked.wireOutputTokens).toBe(123)
  })

  it('separates SSE reasoning from final text and records actual returned usage once', async () => {
    const s = await store(); const c = config(); s.setState({ config: c, presets: [], taskRoutes: {} })
    const fetch = vi.fn(async () => new Response([
      'data: {"choices":[{"delta":{"reasoning_content":"私有推理不作正文"},"finish_reason":null}]}',
      'data: {"choices":[{"delta":{"content":"合成正式原答😀"},"finish_reason":null}]}',
      'data: {"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":2,"completion_tokens":3,"total_tokens":5}}',
      'data: [DONE]',
    ].join('\n\n')+'\n\n', { headers: { 'Content-Type': 'text/event-stream' } })); vi.stubGlobal('fetch', fetch)
    const { streamChat } = await import('../../src/lib/ai/client'); const result: import('../../src/lib/ai/client').StreamResult = {}
    let text = ''; for await (const delta of streamChat(input, c, undefined, result)) text += delta
    expect(text).toBe('合成正式原答😀'); expect(result.usage).toMatchObject({ inputTokens: 2, outputTokens: 3 }); expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each([400,404])('does not change historical model or resend nonretry failure %s', async status => {
    const s = await store(); const c = config(official, 'moonshot-v1-8k'); s.setState({ config: c, presets: [], taskRoutes: {} })
    const fetch = vi.fn(async () => new Response('{"error":{"message":"synthetic model rejection"}}',{status})); vi.stubGlobal('fetch',fetch)
    const { chat } = await import('../../src/lib/ai/client'); await expect(chat(input,c)).rejects.toThrow(String(status))
    expect(fetch).toHaveBeenCalledTimes(1); expect(c.model).toBe('moonshot-v1-8k'); expect(c.baseUrl).toBe(official)
  })
})
