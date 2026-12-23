import { describe, expect, it } from 'vitest'
import { getModelRetirement, getModelRetirementPlan } from '../../src/lib/ai/provider-model-lifecycle'
import { PROVIDER_PRESETS, type AIConfig } from '../../src/lib/types/ai'

const model = 'qwen-max'
const { baseUrl } = PROVIDER_PRESETS.qwen
if (!baseUrl) throw Error('The Qwen lifecycle fixture needs the configured model and endpoint')
const config: AIConfig = {
  ...PROVIDER_PRESETS.qwen,
  provider: 'qwen', model, baseUrl, apiKey: 'synthetic-only', temperature: .3, maxTokens: 1024,
}

describe('issue977 · Qwen 官方下线计划', () => {
  it.each([
    'https://dashscope.aliyuncs.com/compatible-mode/v1',
    'https://dashscope.aliyuncs.com/compatible-mode/v1/',
  ])('准确官方目标显示计划，不提前禁用：%s', baseUrl => {
    const saved = { ...config, baseUrl }
    const before = structuredClone(saved)
    expect(getModelRetirementPlan(saved)).toMatchObject({
      model: 'qwen-max', stopsNewPurchasesOn: '2026-12-30', retiresOn: '2027-03-01',
      sourceUrl: 'https://help.aliyun.com/zh/model-studio/model-depreciation',
    })
    expect(getModelRetirement(saved)).toBeUndefined()
    expect(saved).toEqual(before)
    expect(PROVIDER_PRESETS.qwen.model).toBe('qwen4-max')
  })

  it.each([
    'https://private.invalid/v1',
    'https://dashscope.aliyuncs.com.private.invalid/compatible-mode/v1',
    'https://dashscope.aliyuncs.com/author-gateway/v1',
    'https://dashscope.aliyuncs.com/compatible-mode/v1?author=1',
    'https://synthetic@dashscope.aliyuncs.com/compatible-mode/v1',
    // These aliases belong to embedding, not the provider-chat proxy registry.
    '/qwen-proxy/compatible-mode/v1',
    '/storyforge/qwen-proxy/compatible-mode/v1',
  ])('不把私人地址或相似目标当作官方：%s', baseUrl => {
    expect(getModelRetirementPlan({ ...config, baseUrl })).toBeUndefined()
  })

  it('不把相同型号名套用于其它提供商或其它型号', () => {
    expect(getModelRetirementPlan({ ...config, provider: 'custom' })).toBeUndefined()
    expect(getModelRetirementPlan({ ...config, model: 'qwen-max-author-version' })).toBeUndefined()
    expect(getModelRetirementPlan({ ...config, model: '' })).toBeUndefined()
  })
})
