import { expect, vi } from 'vitest'
import type { AIConfig } from '../../src/lib/types'
import { getModelCapacityV1 } from '../../src/lib/ai/model-capacity'

/** Check both sides of the recorded expiry with fresh requests. Reusing a
 * prepared config would preserve a durable decision and mask the transition. */
export async function inputBudgetsAtExpiry(read: (config: AIConfig) => Promise<number>) {
  const config: AIConfig = { provider: 'deepseek', model: 'deepseek-v4-flash',
    baseUrl: 'https://api.deepseek.com/v1', apiKey: 'isolated-only',
    maxTokens: 8_000, temperature: 0 }
  const checkedAt = Date.parse('2026-11-19T00:00:00Z')
  const record = getModelCapacityV1(config, checkedAt)
  expect(record.confidence).toBe('official')
  expect(record.verifiedAt).toBeLessThanOrEqual(checkedAt)
  expect(record.expiresAt).toBeGreaterThan(checkedAt)
  const clock = vi.spyOn(Date, 'now')
  try {
    clock.mockReturnValue(record.expiresAt - 1)
    const valid = await read({ ...config })
    clock.mockReturnValue(record.expiresAt)
    expect(getModelCapacityV1({ ...config }).confidence).toBe('fallback')
    const expired = await read({ ...config })
    return { valid, expired }
  } finally {
    clock.mockRestore()
  }
}
