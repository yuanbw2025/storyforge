import { describe, expect, it } from 'vitest'
import { getModelRetirement } from '../../src/lib/ai/provider-model-lifecycle'
import { PROVIDER_PRESETS } from '../../src/lib/types/ai'

describe('issue886 exact Claude 4.5 retirement', () => {
  for (const model of ['claude-sonnet-4-5', 'claude-sonnet-4-5-20250929']) {
    it(`identifies ${model} only at Anthropic and registered proxy paths without changing input`, () => {
      for (const baseUrl of ['https://api.anthropic.com/v1', '/claude-proxy/v1', '/storyforge/claude-proxy/v1']) {
        const config = Object.freeze({ provider: 'claude' as const, model, baseUrl })
        expect(getModelRetirement(config)).toMatchObject({ model, retiredOn: '2026-11-30', sourceUrl: 'https://platform.claude.com/docs/en/about-claude/model-deprecations' })
        expect(config.model).toBe(model)
      }
      for (const baseUrl of ['https://private.invalid/v1', 'https://bedrock-runtime.us-east-1.amazonaws.com/v1', 'https://api.anthropic.com.evil.invalid/v1']) {
        expect(getModelRetirement({ provider: 'claude', model, baseUrl })).toBeUndefined()
      }
      expect(getModelRetirement({ provider: 'poe', model, baseUrl: 'https://api.poe.com/v1' })).toBeUndefined()
    })
  }
  it('leaves the current default and other still-active/future-retiring models alone', () => {
    expect(PROVIDER_PRESETS.claude.model).toBe('claude-sonnet-4-6')
    for (const model of ['claude-sonnet-4-6', 'claude-opus-4-5-20251101', 'claude-sonnet-4-5-private']) {
      expect(getModelRetirement({ provider: 'claude', model, baseUrl: 'https://api.anthropic.com/v1' })).toBeUndefined()
    }
  })
})
