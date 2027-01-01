import { getAIProviderCapabilityProfileV1, getJsonObjectResponseCapabilityV1 } from '../../src/lib/ai/provider-capabilities'
import { getModelRetirement } from '../../src/lib/ai/provider-model-lifecycle'
import { discoverModelCapacityV1 } from '../../src/lib/ai/model-capacity'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { chat, streamChat, type StreamResult } from '../../src/lib/ai/client'
import { embedTexts } from '../../src/lib/ai/adapters/embedding-adapter'
import { fetchOpenAIModels } from '../../src/lib/ai/model-list'
import { AI_PROXY_ENDPOINTS, EMBEDDING_PROXY_ENDPOINTS } from '../../src/lib/ai/proxy-endpoints'
import { PROVIDER_PRESETS, type AIConfig, type AIProvider } from '../../src/lib/types/ai'
import { useAIConfigStore as store } from '../../src/stores/ai-config'
import { clearLogs, getLogs } from '../../src/lib/ai/logger'
import { setUsageLoggingEnabled } from '../../src/lib/ai/usage-log'

const initial = store.getInitialState()
const token = 'synthetic-transport-check'
const messages = [{ role: 'user' as const, content: 'synthetic' }]
const usage = { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 }
const observed = { inputTokens: 3, outputTokens: 2, totalTokens: 5 }
const delta = JSON.stringify({ choices: [{ delta: { content: 'OK🙂', reasoning_content: 'private' }, finish_reason: 'stop' }] })
const full = { choices: [{ message: { content: 'OK🙂' }, finish_reason: 'stop' }], usage }
const endpoints = Object.keys(PROVIDER_PRESETS).filter(p => p !== 'codex') as AIProvider[]
function select(provider: AIProvider = 'openai', local?: string): AIConfig {
  const preset = PROVIDER_PRESETS[provider]
  const cfg = { provider, model: preset?.model || 'local-model', apiKey: provider === 'ollama' ? '' : token,
    baseUrl: local ?? preset!.baseUrl!, maxTokens: 0, temperature: 0.3 }
  store.setState({ config: cfg, taskRoutes: {}, presets: [] })
  setUsageLoggingEnabled(false)
  return cfg
}
afterEach(() => {
  setUsageLoggingEnabled(true)
  vi.useRealTimers()
  vi.unstubAllGlobals()
  store.setState(initial, true)
  clearLogs()
  localStorage.clear()
})
function streamResponse(wire: string, split = false) {
  const bytes = new TextEncoder().encode(wire)
  return new Response(split ? new ReadableStream<Uint8Array>({ start(c) {
    for (const byte of bytes) c.enqueue(Uint8Array.of(byte))
    c.close()
  } }) : wire, { headers: { 'Content-Type': 'text/event-stream' } })
}
async function collect(cfg: AIConfig, result: StreamResult, signal?: AbortSignal) {
  let text = ''
  for await (const part of streamChat(messages, cfg, signal, result)) text += part
  return text
}
const cases: [AIProvider, string | undefined][] = [
  ...endpoints.map((p): [AIProvider, undefined] => [p, undefined]),
  ...Object.entries(AI_PROXY_ENDPOINTS).map(([key, v]): [AIProvider, string] => [key as AIProvider, v.proxy]),
  ['custom','http://localhost:1234/v1'], ['custom','https://custom.invalid/v1'],
]
describe('OpenAI-compatible provider contracts', () => {
  it.each(cases)('%s %s keeps the target and authorization for models, probe, chat and compact SSE', async (provider, base) => {
    const cfg = select(provider, base)
    const calls: { url: string; headers: Headers; data?: Record<string, unknown> }[] = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (init.method === 'GET' && url !== cfg.baseUrl + '/models') return Response.json({})
      const data = init.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ url, headers: new Headers(init.headers), data })
      if (!data) return Response.json({ data: [{ id: cfg.model }] })
      return data.stream ? streamResponse(': ping\r\n\r\ndata:' + delta + '\r\n\r\ndata:' + JSON.stringify({ choices: [], usage })
        + '\r\n\r\ndata:[DONE]\r\n\r\n', true) : Response.json(full)
    })
    expect(await fetchOpenAIModels(cfg)).toEqual([cfg.model])
    expect((await store.getState().testConnection()).ok).toBe(true)
    expect(await chat(messages, cfg)).toEqual('OK🙂')
    const result: StreamResult = {}
    const output = await collect(cfg, result)
    expect(calls.map(x => x.url)).toEqual([cfg.baseUrl + '/models', ...Array(3).fill(cfg.baseUrl + '/chat/completions')])
    for (const { headers, data } of calls) {
      expect(headers.get('authorization')).toBe(cfg.apiKey ? 'Bearer ' + token : null)
      if (provider === 'opencode' && data) {
        expect(headers.get('x-opencode-session')).toMatch(/^ses_[0-9a-f]{32}$/)
      } else {
        expect(headers.has('x-opencode-session')).toBe(false)
      }
      if (!data) continue
      expect(headers.get('content-type')).toBe('application/json')
      expect(data.model).toBe(cfg.model)
      expect(data.messages).toHaveLength(1)
    }
    expect(calls[1].data!.stream).toBeFalsy()
    expect(calls[2].data!.stream).toBe(false)
    expect(calls[3].data!.stream).toBe(true)
    expect(output).toEqual('OK🙂')
    expect(result).toMatchObject({ finishReason: 'stop', usage: observed, completion: 'complete' })
  })
  it.each(['\r', '\n', '\r\n'])('joins multiline fields, handles split Unicode and flushes EOF (%j)', async eol => {
    const cfg = select()
    vi.stubGlobal('fetch', async () => streamResponse(['event: message','data: {"choices":', 'data: ' + delta.slice(11), '',
      'data: ' + JSON.stringify({ choices: [], usage })].join(eol), true))
    const result: StreamResult = {}
    expect(await collect(cfg, result)).toBe('OK🙂')
    expect(result).toMatchObject({ usage: observed, completion: 'complete' })
  })
  it.each(['broken', '{"error":{"message":"private"}}'])('does not upgrade an invalid stream to success on DONE (%s)', async bad => {
    const cfg = select()
    const send = vi.fn(async () => streamResponse('data: ' + delta + '\n\ndata: ' + bad + '\n\ndata: [DONE]\n\n'))
    vi.stubGlobal('fetch', send)
    const result: StreamResult = {}
    await expect(collect(cfg, result)).rejects.toMatchObject({ retryable: false })
    expect(result.completion).not.toBe('complete')
    expect(send).toHaveBeenCalledTimes(1)
    expect(getLogs()[0]?.status).toBe('error')
    expect(JSON.stringify(getLogs())).not.toContain('private')
  })
  it.each([[429,'insufficient_quota'], [429,'unspecified'], [503,'billing_hard_limit_reached']] as const)(
    'does not replay a rejected stream for %i %s', async (status, reason) => {
      vi.useFakeTimers()
      const cfg = select()
      const send = vi.fn(async () => new Response(reason, { status }))
      vi.stubGlobal('fetch', send)
      const done = expect(collect(cfg, {})).rejects.toMatchObject({ status })
      await vi.runAllTimersAsync()
      await done
      expect(send).toHaveBeenCalledTimes(1)
    })
  it('only retries explicit throttling within budget and ignores post-DONE deltas', async () => {
    vi.useFakeTimers()
    const send = vi.fn(async () => streamResponse('data:' + delta + '\n\ndata:[DONE]\n\ndata:' + delta + '\n\n'))
      .mockResolvedValueOnce(new Response('rate_limit_exceeded', { status: 429, headers: { 'Retry-After': '2' } }))
    vi.stubGlobal('fetch', send)
    const pending = collect(select(), {})
    await vi.advanceTimersByTimeAsync(1999)
    expect(send).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(await pending).toBe('OK🙂')
    expect(send).toHaveBeenCalledTimes(2)
  })
  it('does not cut short Retry-After or replay after cancellation during backoff', async () => {
    vi.useFakeTimers()
    const send = vi.fn(async () => new Response('rate_limit_exceeded', { status: 429 }))
      .mockResolvedValueOnce(new Response('rate_limit_exceeded', { status: 429, headers: { 'Retry-After': '60' } }))
    vi.stubGlobal('fetch', send)
    const cfg = select()
    const stopped = expect(collect(cfg, {})).rejects.toMatchObject({ status: 429 })
    await vi.runAllTimersAsync()
    await stopped
    expect(send).toHaveBeenCalledTimes(1)
    const controller = new AbortController()
    const cancel = expect(collect(cfg, {}, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
    await vi.advanceTimersByTimeAsync(50)
    controller.abort()
    await vi.runAllTimersAsync()
    await cancel
    expect(send).toHaveBeenCalledTimes(2)
  })
  it('never dispatches already-cancelled embedding inputs', async () => {
    const send = vi.fn(async () => Response.json({ data: [{ index: 0, embedding: [1] }] }))
    vi.stubGlobal('fetch', send)
    const controller = new AbortController()
    controller.abort()
    await expect(embedTexts(['synthetic'], { ...select(), enabled: true }, null, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
    expect(send).not.toHaveBeenCalled()
  })
})

const embeddingTargets: [AIProvider, string, string][] = [
  ['custom', 'BAAI/bge-m3', 'https://api.siliconflow.cn/v1'],
  ['glm', 'embedding-3', 'https://open.bigmodel.cn/api/paas/v4'],
  ['openai', 'text-embedding-3-small', 'https://api.openai.com/v1'],
  ['ollama', 'bge-m3', 'http://localhost:11434/v1'],
  ['qwen', 'text-embedding-v3', 'https://dashscope.aliyuncs.com/compatible-mode/v1'],
]
for (const [provider, model, direct] of embeddingTargets) {
  const proxy = EMBEDDING_PROXY_ENDPOINTS.find(pair => pair.direct === direct)?.proxy
  it.each(proxy ? [direct, proxy] : [direct])('embeds in input order with the selected credentials at %s', async baseUrl => {
    const apiKey = provider === 'ollama' ? '' : token
    const input = ['first', 'second']
    const send = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe(baseUrl + '/embeddings')
      expect(init.method).toBe('POST')
      expect(new Headers(init.headers).get('Authorization')).toBe(apiKey ? 'Bearer ' + token : null)
      expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
      expect(JSON.parse(String(init.body))).toEqual({ input, model })
      return Response.json({ data: [{ index: 1, embedding: [2] }, { index: 0, embedding: [1] }] })
    })
    vi.stubGlobal('fetch', send)
    expect(await embedTexts(input, { enabled: true, provider, model, baseUrl, apiKey })).toEqual([[1], [2]])
    expect(send).toHaveBeenCalledTimes(1)
  })
}

describe('Gemini catalog and metadata identity', () => {
  it.each([
    ['gemini', 'https://generativelanguage.googleapis.com/v1beta/openai', true],
    ['gemini', '/gemini-proxy/v1beta/openai', true],
    ['gemini', 'https://gateway.invalid/v1beta/openai', false],
    ['custom', 'https://generativelanguage.googleapis.com/v1beta/openai', false],
  ] as const)('maps the official resource prefix only for %s %s', async (provider, baseUrl, official) => {
    const config = select(provider, baseUrl)
    const ids = ['gemini-3.6-flash', 'models/gemini-3.6-flash', 'models/gemini-2.0-flash', 'other/gemini-test', 'models/gemini-a/other']
    const names = await fetchOpenAIModels({ ...config, fetchImpl: async () => Response.json({ data: ids.map(id => ({ id })) }) })
    expect(names.sort()).toEqual((official ? ['gemini-3.6-flash', 'gemini-2.0-flash', ...ids.slice(3)] : ids).sort())
    expect(!!getModelRetirement({ ...config, model: 'models/gemini-2.0-flash' })).toBe(official)
  })
  it('requests a single resource prefix without editing the saved model or its exact capacity binding', async () => {
    const config = { ...select('gemini'), model: 'models/gemini-3.6-flash' }
    const calls: string[] = []
    const capacity = await discoverModelCapacityV1(config, async (url, init) => {
      calls.push(String(url))
      const headers = new Headers(init?.headers)
      if (headers.get('x-goog-api-key') !== token || headers.has('authorization')) return Response.error()
      return Response.json({ name: config.model, inputTokenLimit: 1048576, outputTokenLimit: 65536 })
    })
    expect(calls).toEqual(['https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash'])
    expect(config.model).toBe('models/gemini-3.6-flash')
    expect(capacity).toMatchObject({ confidence: 'service', model: config.model, outputLimit: 65536 })
  })
})

describe('opt-in catalog credentials', () => {
  it('keeps unverified capabilities off for the compatible preset', () => {
    expect(getAIProviderCapabilityProfileV1('xindu').nativeToolCalls).toBe('unverified')
    expect(getJsonObjectResponseCapabilityV1('xindu')).toBe('unverified')
  })

  it.each(['', '   '])('does not send catalog, probe or chat requests without a usable key', async apiKey => {
    const request = vi.fn(async () => Response.json(full))
    vi.stubGlobal('fetch', request)
    const cfg = { ...select('xindu'), apiKey }
    store.setState({ config: cfg })
    await expect(fetchOpenAIModels(cfg)).rejects.toThrow('API Key')
    expect((await store.getState().testConnection()).ok).toBe(false)
    await expect(chat(messages, cfg)).rejects.toThrow('API Key')
    expect(request).not.toHaveBeenCalled()
  })
})
