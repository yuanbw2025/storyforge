import { expect, test } from '@playwright/test'

for (const config of [
  { provider: 'poe', baseUrl: 'https://api.poe.com/v1', model: 'GPT-4o' },
  { provider: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-3.5-flash' },
] as const) {
  test(`隔离浏览器实际传输请求 usage 并保持服务端输出容量：${config.provider}`, async ({ page }) => {
    // A synthetic protocol probe, not a new product AI entry. No external
    // request is allowed through and no author browser/profile data is used.
    await page.route(/^https?:\/\//, route => {
      const host = new URL(route.request().url()).hostname
      return ['127.0.0.1', 'localhost'].includes(host) ? route.fallback() : route.abort()
    })
    const requests: Record<string, unknown>[] = []
    const metadata: string[] = []
    await page.route('https://generativelanguage.googleapis.com/v1beta/models/*', async route => {
      metadata.push(route.request().url())
      await route.fulfill({ json: { name: 'models/gemini-3.5-flash', inputTokenLimit: 1048576, outputTokenLimit: 65536 } })
    })
    await page.route('**/chat/completions', async route => {
      const body = route.request().postDataJSON()
      requests.push(body)
      const chunks = ['data: {"choices":[{"delta":{"content":"合成协议回执"},"finish_reason":null}]}', 'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}']
      if (body.stream_options?.include_usage) chunks.push('data: {"choices":[],"usage":{"prompt_tokens":2,"completion_tokens":3,"total_tokens":5}}')
      chunks.push('data: [DONE]')
      await route.fulfill({ contentType: 'text/event-stream', body: config.provider === 'poe'
        ? chunks.map(line => line.replace('data: ', 'data:')).join('\r\n\r\n') + '\r\n\r\n'
        : chunks.join('\n\n') + '\n\n' })
    })
    await page.goto('./')
    const result = await page.evaluate(async providerConfig => {
      const imp = new Function('path', 'return import(path)') as (path: string) => Promise<any>
      const { useAIConfigStore } = await imp('/storyforge/src/stores/ai-config.ts')
      const config = { ...providerConfig, apiKey: 'synthetic-only', maxTokens: 1024, temperature: 0.3 }
      useAIConfigStore.setState({ config, taskRoutes: {} })
      const { streamChat } = await imp('/storyforge/src/lib/ai/client.ts')
      const { getModelCapacityV1 } = await imp('/storyforge/src/lib/ai/model-capacity.ts')
      const receipt: { usage?: { inputTokens: number; outputTokens: number; totalTokens: number } } = {}
      let text = ''
      for await (const chunk of streamChat([{ role: 'user', content: '合成协议请求' }], config, undefined, receipt)) text += chunk
      return { capacity: getModelCapacityV1(config), text, usage: receipt.usage, savedLegacyMaxTokens: useAIConfigStore.getState().config.maxTokens }
    }, config)
    expect(result).toMatchObject({ text: '合成协议回执', usage: { inputTokens: 2, outputTokens: 3, totalTokens: 5 }, savedLegacyMaxTokens: 1024 })
    expect(requests).toHaveLength(1)
    // Capacity is evidence, not an author-supplied wire constraint.
    if (config.provider === 'gemini') {
      expect(metadata).toEqual(['https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash'])
      expect(result.capacity).toMatchObject({ outputLimit: 65_536, confidence: 'service' })
    } else expect(metadata).toEqual([])
    expect(requests[0]).not.toHaveProperty('max_tokens')
    expect(requests[0]).not.toHaveProperty('max_completion_tokens')
    expect(requests[0]).toMatchObject({ model: config.model, stream_options: { include_usage: true } })
  })
}

test('Gemini image reference stays on the explicitly selected direct or local route', async ({ page }) => {
  const observed: { path: string; revision?: string; keyed: boolean }[] = []
  await page.route(/^https?:\/\//, route => {
    const host = new URL(route.request().url()).hostname
    return ['127.0.0.1', 'localhost'].includes(host) ? route.fallback() : route.abort()
  })
  await page.route('**/interactions', async route => {
    const req = route.request()
    const headers = req.headers()
    observed.push({ path: req.url(), revision: headers['api-revision'], keyed: headers['x-goog-api-key'] === 'fixture-only' })
    await route.fulfill({ json: { output_image: { data: 'b2s=' } } })
  })
  await page.goto('./')
  const results = await page.evaluate(async () => {
    const imp = new Function('path', 'return import(path)') as (path: string) => Promise<any>
    const { defaultAtlasImageConnection, atlasImageConfig } = await imp('/storyforge/src/lib/world-map/atlas/image-connection.ts')
    const { requestGeminiReferenceImageV1 } = await imp('/storyforge/src/lib/media/transport.ts')
    const { AI_PROXY_ENDPOINTS } = await imp('/storyforge/src/lib/ai/proxy-endpoints.ts')
    const reply: string[] = []
    for (const baseUrl of [AI_PROXY_ENDPOINTS.gemini.direct, AI_PROXY_ENDPOINTS.gemini.proxy]) {
      const saved = { provider: 'gemini', model: 'gemini-3.6-flash', apiKey: 'fixture-only', baseUrl }
      const route = defaultAtlasImageConnection(saved, '$current')
      const binding = { ...atlasImageConfig(route, saved), model: route.model }
      const data = await requestGeminiReferenceImageV1({ binding, reference: new Blob(['synthetic'], { type: 'image/png' }),
        prompt: 'fixture', ratio: '16:9' })
      reply.push(new TextDecoder().decode(data))
    }
    return reply
  })
  expect(results).toEqual(['ok', 'ok'])
  expect(observed).toEqual([
    { path: 'https://generativelanguage.googleapis.com/v1beta/interactions', revision: '2026-05-20', keyed: true },
    { path: new URL('/gemini-proxy/v1beta/interactions', page.url()).href, revision: '2026-05-20', keyed: true },
  ])
})
