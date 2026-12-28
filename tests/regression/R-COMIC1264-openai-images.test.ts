import { afterEach, describe, expect, it, vi } from 'vitest'
import { imageBindingFromAIConfigV1 } from '../../src/lib/media/capability'
import { requestOpenAICompatibleImagesV1 } from '../../src/lib/media/transport'
import type { AIConfig } from '../../src/lib/types'

const official: AIConfig = {
  provider: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'text-only',
  apiKey: 'test-only', temperature: 0.7, maxTokens: 1024,
}

async function request(config: AIConfig, imageModel?: string) {
  const binding = imageBindingFromAIConfigV1(config, imageModel)
  const send = vi.fn(async (_url: string, _options: RequestInit) => new Response('{"data":[{"b64_json":"AQI="}]}'))
  vi.stubGlobal('fetch', send)
  const result = await requestOpenAICompatibleImagesV1({ binding, prompt: 'lamp', count: 1, width: 1536, height: 1024 })
  expect([...new Uint8Array(result.images[0])]).toEqual([1, 2])
  expect(send).toHaveBeenCalledTimes(1)
  const [url, options] = send.mock.calls[0]
  expect(url).toBe(config.baseUrl.replace(/\/+$/, '') + '/images/generations')
  expect(options.headers).toMatchObject({ Authorization: 'Bearer test-only' })
  return JSON.parse(String(options.body))
}

describe('comic image contract on OpenAI and compatible servers', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each([official.baseUrl + '/', '/openai-proxy/v1', '/storyforge/openai-proxy/v1'])('uses PNG on %s', async baseUrl => {
    expect(await request({ ...official, baseUrl })).toEqual({
      model: 'gpt-image-2.6-flare', prompt: 'lamp', n: 1, size: '1536x1024', output_format: 'png',
    })
  })

  it('preserves an explicit GPT Image choice and does not replace a cleared field', async () => {
    const body = await request(official, 'gpt-image-2.6-sunburst')
    expect(body).toMatchObject({ model: 'gpt-image-2.6-sunburst', output_format: 'png' })
    expect(body).not.toHaveProperty('response_format')
    expect(() => imageBindingFromAIConfigV1(official, '  ')).toThrow()
  })

  it.each([
    { ...official, provider: 'custom' as const, baseUrl: 'https://compatible.example/v1' },
    { ...official, baseUrl: 'https://api.openai.com.example/v1' },
    { ...official, baseUrl: 'https://api.openai.com/private/v1' },
    { ...official, baseUrl: 'https://relay.example/openai-proxy/v1' },
  ])('keeps the existing compatible contract at $baseUrl', async config => {
    expect(imageBindingFromAIConfigV1(config).model).toBe('gpt-image-1')
    const body = await request(config, 'gpt-image-2.6-flare')
    expect(body).toMatchObject({ model: 'gpt-image-2.6-flare', response_format: 'b64_json' })
    expect(body).not.toHaveProperty('output_format')
  })

  it('does not substitute a saved model or retry a rejection', async () => {
    const send = vi.fn(async (_url: string, _options: RequestInit) => new Response(null, { status: 403 }))
    vi.stubGlobal('fetch', send)
    const binding = imageBindingFromAIConfigV1(official, 'gpt-image-1')
    await expect(requestOpenAICompatibleImagesV1({ binding, prompt: 'lamp', count: 1, width: 1024, height: 1024 })).rejects.toThrow('403')
    expect(send).toHaveBeenCalledTimes(1)
    expect(JSON.parse(String(send.mock.calls[0][1].body)).model).toBe('gpt-image-1')
  })
})
