import { expect, it } from 'vitest'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { adaptBeatToOutline, adaptOutlineToBeat } from '../../src/lib/editor/outline-beat-conflict'
import type { DetailedOutline, EmotionBeatCard } from '../../src/lib/types'

it('adapts new scene and beat defaults in the selected language while keeping authored goals and the source intact', async () => {
  const outline = { scenes: [{ title: '场景目标 {p0}', pace: 'fast' }, { title: '', pace: 'slow' }] } as DetailedOutline
  const card = { beats: [] } as unknown as EmotionBeatCard
  const empty = { scenes: [] } as unknown as DetailedOutline
  const original = JSON.stringify([outline, card, empty])
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const copy = projectCopyTranslator(locale)
    const result = adaptBeatToOutline(card, outline, locale)
    expect(result.beats[0].label).toBe(copy.text('/source_fc1b8b2bd3e755e120334c79', { p0: 1 }))
    expect(result.beats[0].sceneGoal).toBe('场景目标 {p0}')
    expect(result.beats[1].sceneGoal).toBe(copy.text('/source_a288d452ea7ca1ce723f29a3'))
    expect(result.beats[1].readerFeeling).toBe(copy.text('/source_82cee9739b2c84a9a3981d72'))
    result.beats[1].sceneGoal = ''
    const restored = adaptOutlineToBeat(empty, result, locale)
    expect(restored.scenes.map(scene => scene.pace)).toEqual(['fast', 'slow'])
    expect(restored.scenes[0].title).toBe('场景目标 {p0}')
    expect(restored.scenes[1].title).toBe(copy.text('/source_0ec67b1e047f111202dd4f5a', { p0: 2 }))
    expect(restored.scenes[1].summary).toBe(copy.text('/source_5256d69908cdb3ab7f57efe4'))
    expect(JSON.stringify([outline, card, empty])).toBe(original)
  }
}, 30000)
