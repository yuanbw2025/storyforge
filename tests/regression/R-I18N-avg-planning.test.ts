import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import original from '../fixtures/i18n/avg-planning-prompts-20261202.json'
import { avgVisualPlanningMethodV1, avgVisualPlanningOutputExampleV1, avgVisualPlanningRoleV1,
  AVG_VISUAL_PLANNING_ROLES_V1, isCurrentAvgVisualPlanningMethodV1 } from '../../src/lib/avg/visual-planning-roles'
import { avgVisualPlanningMethodV5, isCurrentAvgVisualPlanningMethodV5 } from '../../src/lib/avg/visual-planning-roles-v5'
import { avgSoundPlanningMethodV1, avgSoundPlanOutputExampleV1 } from '../../src/lib/avg/sound-planning-role'
import { PRODUCT_PRODUCTION_MESSAGES, productProductionText, type ProductProductionKey } from '../../src/i18n/product-production'

function sameProtocol(before: unknown, after: unknown) {
  if (typeof before === 'string' && (/\p{Script=Han}/u.test(before) || before === 'Original instrumental music with space for dialogue.')) {
    expect(typeof after).toBe('string')
    expect(after).not.toMatch(/\p{Script=Han}/u)
  } else if (Array.isArray(before)) {
    expect(Array.isArray(after)).toBe(true)
    expect((after as unknown[]).length).toBe(before.length)
    before.forEach((value, i) => sameProtocol(value, (after as unknown[])[i]))
  } else if (before && typeof before === 'object') {
    expect(Object.keys(after as object)).toEqual(Object.keys(before))
    Object.entries(before).forEach(([key, value]) => sameProtocol(value, (after as Record<string, unknown>)[key]))
  } else expect(after).toEqual(before)
}
it('preserves nine original complete methods and all fixed messages while rendering native examples and exact current-method variants', () => {
  const digest = (value: string) => createHash('sha256').update(value).digest('hex')
  expect(digest(avgSoundPlanningMethodV1())).toBe(original.hashes.sound)
  expect(AVG_VISUAL_PLANNING_ROLES_V1.map(role => role.label)).toEqual(original.labels)
  const aliases: Record<string, number> = { 16: 10, 17: 12, 56: 55, 61: 48, 62: 49, 63: 50, 64: 51, 65: 52, 66: 53 }
  for (const [id, hash] of Object.entries(original.messageHashes)) {
    const key = ('avgPlanning' + (aliases[id] ?? id)) as ProductProductionKey
    const source = PRODUCT_PRODUCTION_MESSAGES['zh-CN'][key]
    if (typeof source !== 'string') throw new Error('Expected complete planning message')
    const params = Object.fromEntries([...source.matchAll(/\{p\d+\}/g)].map(([token]) => [token.slice(1, -1), token]))
    expect(digest(productProductionText('zh-CN', key, params)), key).toBe(hash)
  }
  for (const kind of [null, 'character', 'environment', 'prop'] as const) {
    expect(digest(avgVisualPlanningMethodV1(kind))).toBe(original.hashes[('v4:' + kind) as keyof typeof original.hashes])
    expect(digest(avgVisualPlanningMethodV5(kind))).toBe(original.hashes[('v5:' + kind) as keyof typeof original.hashes])
    for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
      const example = avgVisualPlanningOutputExampleV1(kind, locale)
      sameProtocol(avgVisualPlanningOutputExampleV1(kind), example)
      for (const format of [avgVisualPlanningMethodV1, avgVisualPlanningMethodV5]) {
        const text = format(kind, locale)
        expect(text).not.toMatch(/\p{Script=Han}/u)
        expect(text).toContain(JSON.stringify(example, null, 2))
      }
      expect(avgVisualPlanningRoleV1(kind, locale).label).not.toMatch(/\p{Script=Han}/u)
    }
    expect(isCurrentAvgVisualPlanningMethodV1(avgVisualPlanningMethodV1(kind, 'en'), kind)).toBe(true)
    expect(isCurrentAvgVisualPlanningMethodV5(avgVisualPlanningMethodV5(kind, 'en'), kind)).toBe(true)
    expect(isCurrentAvgVisualPlanningMethodV1(avgVisualPlanningMethodV1(kind, 'en') + 'tampered', kind)).toBe(false)
    expect(isCurrentAvgVisualPlanningMethodV5(avgVisualPlanningMethodV5(kind, 'en') + 'tampered', kind)).toBe(false)
  }
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    const example = avgSoundPlanOutputExampleV1(locale)
    sameProtocol(avgSoundPlanOutputExampleV1(), example)
    const text = avgSoundPlanningMethodV1(locale)
    expect(text).not.toMatch(/\p{Script=Han}/u)
    expect(text).toContain(JSON.stringify(example, null, 2))
  }
})
