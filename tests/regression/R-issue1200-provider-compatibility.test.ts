import { afterEach, describe, expect, it, vi } from 'vitest'
import { PROVIDER_MODELS, PROVIDER_PRESETS, type AIConfig, type AIProvider } from '../../src/lib/types/ai'
import { getModelRetirement, getModelRetirementPlan } from '../../src/lib/ai/provider-model-lifecycle'
import { getModelCapacityV1, projectModelCapacityFactsV2 } from '../../src/lib/ai/model-capacity'
import { supportsVerifiedJsonObjectResponseForModelV1 } from '../../src/lib/ai/provider-capabilities'
import { useAIConfigStore as store } from '../../src/stores/ai-config'
import { createAIRequestAssessorV2, freezeAIRequestAssessmentContextV2, resolveRequestConfig } from '../../src/lib/ai/client'

const initial = store.getInitialState()
afterEach(() => {
  vi.unstubAllGlobals()
  store.setState(initial, true)
  localStorage.clear()
  sessionStorage.clear()
})

function target(provider: AIProvider, model: string, baseUrl = PROVIDER_PRESETS[provider].baseUrl!): AIConfig {
  return { provider, model, baseUrl, apiKey: 'synthetic-only', temperature: 0.3, maxTokens: 0 }
}

describe('#1200 · new configuration and owner boundaries', () => {
  it.each([
    ['nvidia', 'nvidia/nemotron-3.5-lightning-30b-a3b'],
    ['modelscope', 'Qwen/Qwen3.5-35B-A3B'],
    ['agnes', 'agnes-3.0-flash'],
    ['openai', 'gpt-6-luna'],
    ['qwen', 'qwen4-max'],
    ['glm', 'glm-4.7-flash'],
    ['minimax', 'MiniMax-M3.1-Flash'],
    ['opencode', 'glm-5.3'],
    ['gemini', 'gemini-3.6-flash'],
  ] as const)('selects the new %s preset only after explicit selection', (provider, model) => {
    store.getState().switchProvider(provider)
    const next = store.getState().config
    expect(next).toMatchObject({ provider, model, apiKey: '' })
    expect(getModelRetirement(next) ?? getModelRetirementPlan(next)).toBeUndefined()
  })

  it('keeps all menu IDs unique and includes each suggested default', () => {
    for (const [provider, entries] of Object.entries(PROVIDER_MODELS)) {
      const ids = entries.map(row => row.value)
      expect(new Set(ids).size, provider).toBe(ids.length)
      expect(ids).toContain(PROVIDER_PRESETS[provider].model)
    }
    expect(supportsVerifiedJsonObjectResponseForModelV1({ provider: 'agnes', model: 'agnes-3.0-flash' })).toBe(false)
  })

  it('does not transfer legacy MiniMax credentials across origins or alter the saved preset', () => {
    const old = target('minimax', 'MiniMax-Text-01', 'https://api.minimax.chat/v1')
    store.getState().setConfig(old)
    const id = store.getState().saveAsPreset('legacy')
    store.getState().switchProvider('minimax')
    expect(store.getState().config).toMatchObject({ baseUrl: 'https://api.minimax.cn/v1', apiKey: '' })
    store.getState().applyPreset(id)
    expect(store.getState().config).toMatchObject(old)
  })

  it.each(['kimi-k2.5', 'kimi-k2-0905-preview', 'kimi-k2-thinking'])('advises only on official Kimi retirement of %s', model => {
    expect(getModelRetirement(target('kimi', model))?.model).toBe(model)
    expect(getModelRetirement(target('kimi', model, 'https://private.invalid/v1'))).toBeUndefined()
  })
})

describe('#1200 · synthetic Chat Completions', () => {
  const probes = [
    [target('kimi', 'kimi-k3'), { max_completion_tokens: 1024, reasoning_effort: 'low' }],
    [target('kimi', 'kimi-k3.1-pro', '/storyforge/kimi-proxy/v1'), { max_completion_tokens: 1024, reasoning_effort: 'low' }],
    [target('minimax', 'MiniMax-M3.1-Flash', 'https://api.minimax.cn/v1'), { max_completion_tokens: 1024, reasoning_effort: 'low' }],
    [target('openai', 'gpt-6-luna', '/openai-proxy/v1'), { max_completion_tokens: 32, reasoning_effort: 'none' }],
    [target('qwen', 'qwen4-max'), { max_tokens: 32, enable_thinking: false }],
    [target('glm', 'glm-4.7-flash'), { max_tokens: 32, thinking: { type: 'disabled' } }],
    [target('nvidia', 'nvidia/nemotron-3.5-lightning-30b-a3b'), { max_tokens: 1024 }],
    [target('modelscope', 'Qwen/Qwen3.5-35B-A3B'), { max_tokens: 1024 }],
    [target('deepseek', 'deepseek-flash'), { max_tokens: 32, thinking: { type: 'disabled' } }],
    [target('kimi', 'kimi-k3.1-pro-highspeed'), { max_completion_tokens: 1024, reasoning_effort: 'low' }],
    [target('minimax', 'MiniMax-M3'), { max_completion_tokens: 32, thinking: { type: 'disabled' } }],
    [target('kimi', 'kimi-k3', 'https://private.invalid/v1'), { max_tokens: 32 }],
    [target('openai', 'gpt-6-luna', 'https://private.invalid/openai-proxy/v1'), { max_tokens: 32 }],
    [target('minimax', 'MiniMax-M3.1-Flash', 'https://api.minimax.chat/v1'), { max_tokens: 32 }],
    [target('qwen', 'qwen4-max', 'https://private.invalid/v1'), { max_tokens: 32 }],
  ] as const
  it.each(probes)('uses a bounded single connection request for %o', async (config, expected) => {
    store.setState({ config })
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ choices: [{ message: { content: 'OK' } }] }))
    vi.stubGlobal('fetch', send)
    expect(await store.getState().testConnection()).toMatchObject({ ok: true })
    expect(send).toHaveBeenCalledTimes(1)
    const [url, init] = send.mock.calls[0]
    expect(url).toBe(config.baseUrl + '/chat/completions')
    expect(JSON.parse(String(init?.body))).toEqual({ model: config.model, messages: [expect.objectContaining({ role: 'user' })], ...expected })
  })

  it.each([400, 401, 403, 404, 429])('never retries a rejected connection or changes the selected ID (%i)', async status => {
    const config = target('kimi', 'kimi-k3')
    store.setState({ config })
    const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ error: { message: 'synthetic' } }, { status }))
    vi.stubGlobal('fetch', send)
    expect(await store.getState().testConnection()).toMatchObject({ ok: false, statusCode: status })
    expect(send).toHaveBeenCalledTimes(1)
    expect(store.getState().config).toEqual(config)
  })

  it.each(probes.slice(0, 4))('uses the explicit budget on the final wire for %o', async config => {
    store.setState({ config })
    const context = await freezeAIRequestAssessmentContextV2(resolveRequestConfig(config))
    const assessor = createAIRequestAssessorV2(context)
    const input = [{ role: 'user' as const, content: 'synthetic' }]
    const constraint = { version: 'explicit-author-consumption-v2' as const, sourceEvidenceHash: 'a'.repeat(64),
      maxModelCalls: null, maxInputTokens: null, maxOutputTokens: 123, maxCostUsd: null }
    const result = assessor.assess(input, {}, constraint, true)
    const body = JSON.parse(result.wire)
    expect(result.wireOutputTokens).toBe(123)
    expect(result.sentParameters.max_completion_tokens).toBe(123)
    expect(body.max_completion_tokens).toBe(123)
    expect(body).not.toHaveProperty('max_tokens')
    if (config.provider === 'openai') expect(body.temperature).toBe(config.temperature)
    else expect(body).not.toHaveProperty('temperature')
    expect(body.reasoning_effort).toBe(config.provider === 'openai' ? 'none' : undefined)
    const noLimit = JSON.parse(assessor.assess(input, {}, { ...constraint, maxOutputTokens: null }).wire)
    expect(noLimit).not.toHaveProperty('max_completion_tokens')
    expect(noLimit).not.toHaveProperty('max_tokens')
  })
})

describe('#1200 · independently dated capacity evidence', () => {
  const now = Date.parse('2026-12-23T12:00:00Z')
  it.each([
    ['agnes', 'agnes-3.0-flash', 65536], ['openai', 'gpt-6-luna', 128000],
    ['deepseek', 'deepseek-flash', 393216], ['gemini', 'gemini-3.6-flash', 65536],
  ] as const)('bounds newly verified %s limits without rewriting history', (provider, model, outputLimit) => {
    const config = target(provider, model)
    const current = getModelCapacityV1(config, now)
    expect(current).toMatchObject({ confidence: 'official', outputLimit })
    expect(getModelCapacityV1(config, current.verifiedAt - 1).confidence).toBe('fallback')
    expect(getModelCapacityV1(config, current.expiresAt).confidence).toBe('fallback')
    const privateTarget = { ...config, baseUrl: 'https://private.invalid/v1' }
    expect(getModelCapacityV1(privateTarget, now).confidence).toBe('fallback')
    expect(projectModelCapacityFactsV2(privateTarget, 'a'.repeat(64), now).contextTokens?.basis).not.toBe('official-endpoint')
  })

  it('preserves the gap, shutdown cutoffs and previously frozen requests', () => {
    const saved = target('openai', 'gpt-4o')
    const frozen = getModelCapacityV1(saved, Date.parse('2026-12-21T00:00:00Z'))
    expect(frozen.confidence).toBe('fallback')
    expect(getModelCapacityV1(saved, now).confidence).toBe('official')
    expect(getModelCapacityV1({ ...saved, modelCapacity: frozen }, now)).toEqual(frozen)
    expect(getModelCapacityV1(saved, Date.parse('2027-01-14T00:00:00Z')).confidence).toBe('fallback')
    expect(getModelCapacityV1(target('gemini', 'gemini-2.5-flash'), now).confidence).toBe('fallback')
    expect(getModelCapacityV1(target('agnes', 'agnes-2.5-flash'), now).confidence).toBe('fallback')
  })
})
