import { afterEach, expect, it, vi } from 'vitest'
import { getLang, setLang } from '../../src/i18n'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import * as capabilities from '../../src/lib/product-production/capabilities'
import { runTextOpenWorldConfiguredProductionModelV1 } from '../../src/lib/open-world/production-model-protocol'
import type { ProviderBindingReceiptV1 } from '../../src/lib/product-production/capabilities'

const originalLanguage = getLang()
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); setLang(originalLanguage) })

it('uses the captured English transport instructions and preserves atomic author context and untrusted repair data verbatim', async () => {
  await prepareProjectCopyLocale('en')
  setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('No provider request is permitted') }))
  const provider = vi.spyOn(capabilities, 'runConfiguredProductionTextWithOutcomeV1').mockResolvedValue({
    output: '{"fixture":true}', bindingReceipt: {} as ProviderBindingReceiptV1,
  })
  const contextText = JSON.stringify({ title: '作者原题 / français', text: 'Keep {authorText} \\n and 中文' })
  const repairFeedbackText = '作者修复要求 {repair} / gardez le nom 原名'
  const input = {
    instructionLocale: 'en' as const, projectId: 1, requirementKey: 'fixture.text', expectedCapabilityHash: 'a'.repeat(64),
    category: 'text-open-world.production.mainline.v1', system: 'Use the verified source contract.', contextText,
    maximumOutputTokens: 100, signal: new AbortController().signal, repairFeedbackText,
  }
  await runTextOpenWorldConfiguredProductionModelV1(input)
  expect(provider).toHaveBeenCalledOnce()
  const delivered = provider.mock.calls[0]![0]
  expect(delivered.messages).toHaveLength(3)
  expect(delivered.messages[0]!.content).toContain(input.system)
  expect(delivered.messages[0]!.content).not.toMatch(/\p{Script=Han}/u)
  expect(delivered.messages[0]!.content).toContain('repair-feedback')
  expect(delivered.messages[1]).toEqual({ role: 'user', content: contextText })
  expect(JSON.parse(delivered.messages[2]!.content)).toEqual({
    schema: 'storyforge.text-open-world-untrusted-repair-feedback', version: 1, trust: 'untrusted-data', content: repairFeedbackText,
  })
  expect(delivered.maximumOutputTokens).toBe(100)
  expect(delivered.expectedCapabilityHash).toBe(input.expectedCapabilityHash)
  expect(delivered.signal).toBe(input.signal)
  expect(delivered.responseFormat).toBe('json_object')
  expect(delivered.thinkingMode).toBe('disabled')
  expect(getLang()).toBe('zh-CN')
  expect(fetch).not.toHaveBeenCalled()
})
