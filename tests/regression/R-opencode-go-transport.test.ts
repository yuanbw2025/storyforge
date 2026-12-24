import { afterEach, describe, expect, it, vi } from 'vitest'
import { chat, chatWithImagesV1, streamChat, type AICallMeta } from '../../src/lib/ai/client'
import { clearLogs, getLogs } from '../../src/lib/ai/logger'
import { setUsageLoggingEnabled } from '../../src/lib/ai/usage-log'
import { useAIConfigStore as store } from '../../src/stores/ai-config'
import type { AIConfig } from '../../src/lib/types/ai'
import { createAndroidFetch } from '../../src/lib/platform/android-fetch'

const initial = store.getInitialState()
const direct = 'https://opencode.ai/zen/go/v1'
const current = 'https://opencode.ai/inference/go/openai/v1'
const header = 'x-opencode-session'
const full = { choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }] }
const message = () => [{ role: 'user' as const, content: 'synthetic text' }]
const config = (baseUrl = direct, provider: AIConfig['provider'] = 'opencode'): AIConfig => ({
  provider, baseUrl, apiKey: 'probe-only', model: 'glm-5.3', maxTokens: 0, temperature: .2,
})
function fixture(cfg = config()) {
  setUsageLoggingEnabled(false)
  store.setState({ config: cfg, presets: [], taskRoutes: {} })
  const calls: RequestInit[] = []
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    calls.push(init)
    return JSON.parse(String(init.body)).stream
      ? new Response('data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n')
      : Response.json(full)
  })
  return calls
}
const id = (req: RequestInit) => new Headers(req.headers).get(header)
async function stream(cfg: AIConfig, meta?: AICallMeta) {
  let value = ''
  for await (const part of streamChat(message(), cfg, undefined, {}, meta)) value += part
  expect(value).toBe('ok')
}
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  store.setState(initial, true)
  setUsageLoggingEnabled(true)
  clearLogs()
})
describe('#394 Go inference sessions', () => {
  it.each([direct, current, '/opencode-proxy/v1', '/storyforge/opencode-proxy/v1'])('isolates probes, conversations and standalone calls on %s', async base => {
    const cfg = config(base), calls = fixture(cfg)
    const meta = { projectId: 10, transportConversation: { kind: 'planner' as const, id: 34 } }
    expect((await store.getState().testConnection()).ok).toBe(true)
    expect(await chat(message(), cfg, meta)).toBe('ok')
    await stream(cfg, structuredClone(meta))
    await chat(message(), cfg, { ...meta, transportConversation: { kind: 'planner', id: 35 } })
    await chat(message(), cfg, { ...meta, transportConversation: { kind: 'runtime', id: 34 } })
    await chat(message(), cfg, { ...meta, projectId: 11 })
    await chatWithImagesV1(message(), [{ label: 'a', detail: 'low', dataUrl: 'data:image/png;base64,AA==' }], cfg)
    await chat(message(), cfg)
    expect(calls).toHaveLength(8)
    for (const init of calls) {
      const h = new Headers(init.headers)
      expect(id(init)).toMatch(/^ses_[0-9a-f]{32}$/)
      expect(h.get('user-agent')).toMatch(/^StoryForge\//)
      expect(h.get('authorization')).toBe('Bearer probe-only')
      expect(init).toMatchObject({ credentials: 'omit', redirect: 'error' })
      expect(String(init.body)).not.toMatch(/ses_|transportConversation|opencode-session/)
      expect(JSON.stringify(getLogs())).not.toContain(id(init)!)
    }
    expect(id(calls[1])).toBe(id(calls[2]))
    expect(new Set(calls.map(id)).size).toBe(7)
  })
  it('retains one session across a permitted stream retry', async () => {
    const cfg = config()
    fixture(cfg)
    vi.useFakeTimers()
    const send = vi.fn<typeof fetch>(fetch).mockResolvedValueOnce(new Response('rate_limit_exceeded', { status: 429 }))
    vi.stubGlobal('fetch', send)
    const pending = stream(cfg)
    await vi.runAllTimersAsync()
    await pending
    const ids = send.mock.calls.map(([, init]) => id(init!))
    expect(ids[0]).toBeTruthy()
    expect(ids).toEqual([ids[0], ids[0]])
  })
  it.each([config(direct, 'openai'), config(direct, 'custom'), config('https://opencode.ai/inference/openai/v1'),
    config('https://opencode.ai.example.invalid/zen/go/v1'), config('https://relay.invalid/opencode-proxy/v1'),
    config(direct + '?target=other'), config(direct + '#other')])('leaves other endpoints and providers alone ($provider $baseUrl)', async cfg => {
    const calls = fixture(cfg)
    await store.getState().testConnection()
    await chat(message(), cfg)
    for (const call of calls) {
      expect(id(call)).toBeNull()
      expect(new Headers(call.headers).has('user-agent')).toBe(false)
    }
  })
  it('keeps session and client identity through the Android bridge', async () => {
    const cfg = config()
    fixture(cfg)
    const open = vi.fn(async (_input: { headers: Record<string,string> }) => ({ status: 200, headers: {} }))
    const read = vi.fn().mockResolvedValueOnce({ done: false, data: btoa(JSON.stringify(full)) }).mockResolvedValue({ done: true })
    vi.stubGlobal('fetch', createAndroidFetch({ open, read, cancel: async () => {} }, fetch, 'https://localhost'))
    expect(await chat(message(), cfg)).toBe('ok')
    expect(open).toHaveBeenCalledTimes(1)
    const { headers } = open.mock.calls[0][0]
    expect(headers[header]).toMatch(/^ses_[0-9a-f]{32}$/)
    expect(headers['user-agent']).toMatch(/^StoryForge\//)
  })
})
