import { expect, it } from 'vitest'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { productProductionVisionPreflightSystemV1, productProductionVisualReviewSystemV1 } from '../../src/lib/product-production/production-executor'

const author = 'Author 原文 {keep} 😀', hash = 'a'.repeat(64)
it('reads six complete vision instructions while protocol IDs, budgets and author contract bytes remain exact', async () => {
  const expected = new Map([['media.visual.001', hash]])
  const contracts = [{ artifactKey: 'media.visual.001', description: author, hardConstraints: [author] }]
  const skeleton = [{ artifactKey: 'media.visual.001', contentHash: hash, verdict: 'accept', scores: { requirementFit: 1 }, issues: [] }]
  const original = JSON.stringify({ expected: [...expected], contracts, skeleton }), values = new Set<string>()
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const preflight = productProductionVisionPreflightSystemV1(locale)
    const review = productProductionVisualReviewSystemV1(locale, expected, contracts, skeleton)
    expect(preflight).toContain('black'); expect(preflight).toContain('observedQuadrants')
    expect(preflight).toContain('storyforge.text-adventure-vision-capability-preflight-model-output')
    expect(review).toContain('storyforge.text-adventure-visual-quality-model-output')
    expect(review).toContain('accept|revise|replace|human-review')
    expect(review).toContain(JSON.stringify([...expected])); expect(review).toContain(JSON.stringify(contracts)); expect(review).toContain(JSON.stringify(skeleton))
    expect(review).toContain(author); expect(review).toContain('160')
    if (locale !== 'zh-CN') {
      expect(preflight).not.toMatch(/\p{Script=Han}/u)
      expect(review.split(author).join('')).not.toMatch(/\p{Script=Han}/u)
    }
    values.add(review)
  }
  expect(values.size).toBe(6)
  expect(JSON.stringify({ expected: [...expected], contracts, skeleton })).toBe(original)
})

it('keeps legacy requests without a saved locale and formats empty review sets without inventing or modifying records', async () => {
  await prepareProjectCopyLocale('zh-CN')
  const expected = new Map<string, string>()
  expect(productProductionVisionPreflightSystemV1()).toBe(productProductionVisionPreflightSystemV1('zh-CN'))
  expect(productProductionVisualReviewSystemV1(undefined, expected, [], [])).toBe(productProductionVisualReviewSystemV1('zh-CN', expected, [], []))
  expect(expected.size).toBe(0)
})
