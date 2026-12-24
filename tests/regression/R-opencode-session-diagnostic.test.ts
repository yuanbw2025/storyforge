import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearLogs, formatLog, getLogs } from '../../src/lib/ai/logger'
import { PROVIDER_PRESETS, type AIConfig } from '../../src/lib/types/ai'
import { useAIConfigStore as store } from '../../src/stores/ai-config'

const direct = PROVIDER_PRESETS.opencode.baseUrl!
const missing = 'Request is missing x-opencode-session and cannot be routed efficiently.'
const initial = store.getInitialState()

afterEach(() => {
  vi.unstubAllGlobals()
  store.setState(initial, true)
  clearLogs()
})

async function probe(baseUrl: string, status: number, message: string, plain = false) {
  const config: AIConfig = {
    provider: 'opencode', baseUrl, model: 'glm-5.3', apiKey: 'synthetic-probe-only', temperature: 0.3, maxTokens: 0,
  }
  store.setState({ config })
  const send = vi.fn<typeof fetch>().mockResolvedValue(plain
    ? new Response(message, { status }) : Response.json({ error: { message } }, { status }))
  vi.stubGlobal('fetch', send)
  const result = await store.getState().testConnection()
  expect(send).toHaveBeenCalledTimes(1)
  expect(send.mock.calls[0][0]).toBe(baseUrl + '/chat/completions')
  expect(store.getState().config).toEqual(config)
  expect(result).toMatchObject({ ok: false, statusCode: status })
  const entry = getLogs().find(log => log.id === result.logId)!
  expect(entry.statusCode).toBe(status)
  const line = formatLog(entry)
  expect(line).not.toContain(config.apiKey)
  return [result.message, line]
}

describe('#1209 · OpenCode Go session diagnostics', () => {
  it.each([
    [direct, 403, false], ['/opencode-proxy/v1', 400, true], ['/storyforge/opencode-proxy/v1', 429, false],
    ['https://opencode.ai/inference/go/openai/v1', 401, true],
  ] as const)('explains the missing session on %s (%i)', async (url, status, plain) => {
    for (const text of await probe(url, status, missing, plain)) {
      expect(text).toContain(missing)
      expect(text).toContain('会话标识')
      expect(text).not.toMatch(/API Key 权限不足|API Key 无效|请求频率超限/)
    }
  })

  it.each([
    ['https://opencode.ai.example.invalid/zen/go/v1', missing],
    ['https://relay.invalid/opencode-proxy/v1', missing],
    ['https://opencode.ai/inference/openai/v1', missing],
    [direct, 'Forbidden'], [direct, 'x-opencode-session present but access denied'],
  ])('keeps unrelated access errors on %s (%s)', async (url, reason) => {
    const [text] = await probe(url, 403, reason)
    expect(text).toContain('API Key 权限不足')
    expect(text).not.toContain('会话标识')
  })

  it.each([
    [403, 'insufficient_quota', '账户余额不足'], [429, 'rate limit', '请求频率超限'],
  ] as const)('keeps the actual quota or throttling explanation (%i)', async (status, reason, expected) => {
    expect((await probe(direct, status, reason))[0]).toContain(expected)
  })
})
