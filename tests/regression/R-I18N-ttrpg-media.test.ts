import { createHash } from 'node:crypto'
import { beforeEach, afterEach, expect, it } from 'vitest'
import legacy from '../fixtures/i18n/ttrpg-media-scenario-20261202.json'
import { db } from '../../src/lib/db/schema'
import { i18nTtrpgMediaFixtureV1 } from '../helpers/i18n-ttrpg-media'
import { ttrpgScenarioPromptV1, TTRPG_SCENARIO_PROMPT_V1 } from '../../src/lib/ttrpg/scenario-prompt'
import { ttrpgOpenProductionMediaPromptV1, assertTtrpgOpenProductionMediaRequirementsV1 } from '../../src/lib/ttrpg/open-production-media'
import { productProductionTaskSystemV1 } from '../../src/lib/product-production/production-executor'
import { PRODUCT_PRODUCTION_MESSAGES, productProductionText, type ProductProductionKey } from '../../src/i18n/product-production'

beforeEach(async () => { await db.delete(); await db.open() })
afterEach(async () => { await db.delete() })
const digest = (text: string) => createHash('sha256').update(text).digest('hex')
function originalStrings(value: unknown): string[] {
  return typeof value === 'string' ? /\p{Script=Han}/u.test(value) ? [value] : []
    : value && typeof value === 'object' ? Object.values(value).flatMap(originalStrings) : []
}
function protocol(text: string): unknown {
  return JSON.parse(text.split('\n').find(line => line.startsWith('{"schema":'))!)
}
function sameProtocol(before: unknown, after: unknown) {
  if (typeof before === 'string' && /\p{Script=Han}/u.test(before)) {
    expect(typeof after).toBe('string')
    expect(after).not.toMatch(/\p{Script=Han}/u)
  } else if (Array.isArray(before)) {
    expect(Array.isArray(after)).toBe(true)
    expect((after as unknown[]).length).toBe(before.length)
    before.forEach((value, index) => sameProtocol(value, (after as unknown[])[index]))
  } else if (before && typeof before === 'object') {
    expect(Object.keys(after as object)).toEqual(Object.keys(before))
    Object.entries(before).forEach(([key, value]) => sameProtocol(value, (after as Record<string, unknown>)[key]))
  } else expect(after).toEqual(before)
}

it('preserves original complete media/scenario prompts and renders all translated columns without changing authored content', async () => {
  const { brief, context, authored } = await i18nTtrpgMediaFixtureV1()
  const original = structuredClone({ brief, context })
  expect(digest(ttrpgOpenProductionMediaPromptV1(brief, context))).toBe(legacy.mediaHash)
  expect(digest(TTRPG_SCENARIO_PROMPT_V1)).toBe(legacy.scenarioHash)
  expect(ttrpgScenarioPromptV1()).toBe(TTRPG_SCENARIO_PROMPT_V1)
  for (const [id, hash] of Object.entries(legacy.messageHashes)) {
    const key = ('ttrpgMedia' + id) as ProductProductionKey
    const source = PRODUCT_PRODUCTION_MESSAGES['zh-CN'][key]
    if (typeof source !== 'string') throw new Error('Expected complete system message')
    const params = Object.fromEntries([...source.matchAll(/\{p\d+\}/g)].map(([token]) => [token.slice(1, -1), token]))
    expect(digest(productProductionText('zh-CN', key, params))).toBe(hash)
  }
  const authoredStrings = originalStrings(context)
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    const media = ttrpgOpenProductionMediaPromptV1({ ...brief, instructionLocale: locale }, context)
    expect(media).toContain(authored)
    expect(media).toContain('1000')
    expect(media).not.toContain('1,000')
    expect(media).not.toContain('1.000')
    expect(authoredStrings.reduce((text, value) => text.split(value).join('[original]'), media)).not.toMatch(/\p{Script=Han}/u)
    const scenario = ttrpgScenarioPromptV1(locale)
    expect(scenario).not.toMatch(/\p{Script=Han}/u)
    sameProtocol(protocol(TTRPG_SCENARIO_PROMPT_V1), protocol(scenario))
  }
  expect(productProductionTaskSystemV1('content.product-module', { ...brief, ttrpgOpen: undefined,
    instructionLocale: 'en' })).toContain(ttrpgScenarioPromptV1('en'))
  expect(() => ttrpgOpenProductionMediaPromptV1({ ...brief, instructionLocale: 'en',
    media: { ...brief.media, voiceLineCount: 1 } }, context)).toThrow('Voice acting requires')
  expect(() => assertTtrpgOpenProductionMediaRequirementsV1({ context, visual: [], audio: [] }, 'en')).toThrow('every explicitly required production slot')
  expect({ brief, context }).toEqual(original)
})
