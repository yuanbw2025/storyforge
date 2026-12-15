import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import original from '../fixtures/i18n/ttrpg-open-production-prompts-20261202.json'
import { ttrpgOpenProductionSystemPromptV1, ttrpgOpenProductionSystemPromptV2,
  ttrpgOpenProductionSystemPromptV3, ttrpgOpenProductionOutputTypesV2 } from '../../src/lib/ttrpg/open-production-prompts'

const digest = (text: string) => createHash('sha256').update(text).digest('hex')
const tasks = ['ttrpg.open.source-facts', 'ttrpg.open.rule-system', 'ttrpg.open.situation-layer'] as const
it('preserves ten complete legacy prompts and the exact wire types while rendering native resource columns', () => {
  for (const task of tasks) {
    const systems = { v1: ttrpgOpenProductionSystemPromptV1, v2: ttrpgOpenProductionSystemPromptV2,
      v3: ttrpgOpenProductionSystemPromptV3 }
    for (const [version, format] of Object.entries(systems)) {
      const expected = original.hashes[(version + ':' + task) as keyof typeof original.hashes]
      expect(digest(format(task)!)).toBe(expected)
      for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
        const prompt = format(task, locale)!
        expect(prompt, version + ':' + task + ':' + locale).not.toMatch(/\p{Script=Han}/u)
        if (version !== 'v1') {
          const types = ttrpgOpenProductionOutputTypesV2(task, locale)
          expect(digest(types)).toBe(original.types[task])
          expect(prompt).toContain(types)
        }
      }
    }
  }
  expect(digest(ttrpgOpenProductionSystemPromptV3('ttrpg.open.media-plan'))).toBe(original.hashes['v3:ttrpg.open.media-plan'])
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    const media = ttrpgOpenProductionSystemPromptV3('ttrpg.open.media-plan', locale)
    expect(media).not.toMatch(/\p{Script=Han}/u)
    expect(media).toContain('"schema":"storyforge.product-media-requirements-artifact","version":2,"visual":[],"audio":[]')
    expect(media).toContain('media.audio.001')
    expect(media).toContain('open.entry.text')
  }
  expect(ttrpgOpenProductionSystemPromptV1('unknown', 'en')).toBeNull()
  expect(() => ttrpgOpenProductionSystemPromptV2('unknown' as typeof tasks[number], 'en')).toThrow('Unregistered V2 production task')
})
