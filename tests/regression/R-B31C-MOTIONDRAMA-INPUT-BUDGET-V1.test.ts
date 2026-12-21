import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inputBudgetsAtExpiry } from '../helpers/input-budget-window'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { motionDramaStageInputBudgetV1 } from '../../src/lib/motion-drama/durable-production'
import { useAIConfigStore } from '../../src/stores/ai-config'

const previous = useAIConfigStore.getState()

describe('B31c · 漫剧前期阶段输入预算跟随已证实容量（固定值仅为下限）', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', async () => Response.json({ models: [] }))
  })
  afterEach(() => { vi.unstubAllGlobals() })
  afterEach(() => { useAIConfigStore.setState(previous, true); resetModelCapacityForTestsV1() })

  it('已证实大容量模型：预算高于原 64k 参考，不再被固定应用额度压住来源', async () => {
    const { valid, expired } = await inputBudgetsAtExpiry(aiConfig => motionDramaStageInputBudgetV1({
      aiConfig, projectId: 1, category: 'motion-drama.professional', outputReservation: 32_000,
    }))
    expect(valid).toBeGreaterThan(64_000)
    expect(expired).toBe(64_000)
  })

  it('未知/保守容量：不低于原 64k 参考，且不放大作者显式上限', async () => {
    useAIConfigStore.setState({
      config: { provider: 'custom', model: 'unknown-conservative-model',
        baseUrl: 'https://isolated.invalid/v1', apiKey: 'isolated-only',
        contextWindow: 262_144, maxTokens: 4_000, temperature: 0 },
      presets: [], taskRoutes: {},
    })
    const budget = await motionDramaStageInputBudgetV1({
      projectId: 1, category: 'motion-drama.professional', outputReservation: 16_000,
    })
    expect(budget).toBeGreaterThanOrEqual(64_000)
  })
})
