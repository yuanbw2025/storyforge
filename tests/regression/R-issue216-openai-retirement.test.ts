import { describe, expect, it } from 'vitest'
import { getModelRetirement, getModelRetirementPlan } from '../../src/lib/ai/provider-model-lifecycle'
import { PROVIDER_PRESETS } from '../../src/lib/types/ai'

const provider = 'openai' as const
const baseUrl = 'https://api.openai.com/v1'
const sourceUrl = 'https://developers.openai.com/api/docs/deprecations'

describe('OpenAI text model retirement notices', () => {
  it.each([
    'gpt-4o', 'gpt-4o-2024-08-06', 'gpt-4o-2024-11-20',
    'gpt-4o-mini', 'gpt-4o-mini-2024-07-18',
    'gpt-4.1', 'gpt-4.1-2025-04-14', 'gpt-4.1-mini', 'gpt-4.1-mini-2025-04-14',
  ])('preserves the exact scheduled model and endpoint for %s', model => {
    for (const url of [baseUrl, baseUrl + '/', '/openai-proxy/v1', '/storyforge/openai-proxy/v1']) {
      const input = Object.freeze({ provider, model, baseUrl: url })
      expect(getModelRetirementPlan(input)).toEqual({ provider, model, retiresOn: '2027-01-14', sourceUrl })
      expect(getModelRetirement(input)).toBeUndefined()
    }
  })

  it.each(['gpt-4.1-nano', 'gpt-4.1-nano-2025-04-14', 'gpt-4o-2024-05-13'])('distinguishes the earlier shutdown of %s', model => {
    const input = { provider, model, baseUrl }
    expect(getModelRetirement(input)).toEqual({ provider, model, retiredOn: '2026-10-23', sourceUrl })
    expect(getModelRetirementPlan(input)).toBeUndefined()
  })

  it('does not infer the model from a prefix or an official target from a label', () => {
    expect(PROVIDER_PRESETS.openai).toMatchObject({ baseUrl, model: 'gpt-6-luna' })
    for (const model of ['gpt-4o-audio', 'gpt-4o-private', 'gpt-4.1-2026-10-14', 'gpt-6-luna', '']) {
      expect(getModelRetirementPlan({ provider, model, baseUrl })).toBeUndefined()
    }
    for (const model of ['gpt-4o', 'gpt-4.1-nano']) {
      for (const input of [
        { provider: 'custom' as const, baseUrl },
        { provider: 'poe' as const, baseUrl: 'https://api.poe.com/v1' },
        ...['https://api.openai.com.invalid/v1', 'https://private.invalid/openai-proxy/v1',
          baseUrl + '/private', baseUrl + '?proxy', '/private/openai-proxy/v1'].map(url => ({ provider, baseUrl: url })),
      ]) {
        expect(getModelRetirementPlan({ ...input, model })).toBeUndefined()
        expect(getModelRetirement({ ...input, model })).toBeUndefined()
      }
    }
  })
})
